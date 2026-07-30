"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { RoutineDisplay } from "@/components/routine/routine-display";
import type { Routine } from "@/lib/ai/recommendation-engine";
import { CheckCircle, ExternalLink } from "lucide-react";
import { createBrowserClient } from "@/lib/supabase";

interface Influencer {
  id: string;
  handle: string;
  platform: string;
  follower_count: number;
  storefront_slug: string;
  bio: string;
  verified: boolean;
  created_at: string;
  profiles: {
    full_name: string;
    avatar_url?: string;
  };
  social_links?: {
    instagram_url?: string;
    youtube_url?: string;
    tiktok_url?: string;
  };
}

interface StorefrontRoutine extends Routine {
  id?: string;
  generated_at?: string | null;
}

export default function InfluencerStorefrontPage() {
  const params = useParams();
  const influencerSlug = params.influencer as string;
  const supabase = createBrowserClient();

  const [influencer, setInfluencer] = useState<Influencer | null>(null);
  const [routines, setRoutines] = useState<StorefrontRoutine[]>([]);
  const [posts, setPosts] = useState<
    Array<{ id: string; content: string; image_url?: string; created_at: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (influencerSlug) {
      fetchInfluencerData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [influencerSlug]);

  const fetchInfluencerData = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data, error: infError } = await supabase
        .from("influencers")
        .select("*, profiles(full_name, avatar_url)")
        .eq("storefront_slug", influencerSlug)
        .single();

      if (infError || !data) {
        throw new Error("Influencer not found");
      }

      setInfluencer(data);

      const [routinesRes, postsRes] = await Promise.all([
        fetch(`/api/influencers/${influencerSlug}/routines`),
        fetch(`/api/influencers/${influencerSlug}/posts`),
      ]);

      if (routinesRes.ok) {
        const body = await routinesRes.json();
        setRoutines(body.routines || []);
      }

      if (postsRes.ok) {
        const body = await postsRes.json();
        setPosts(body.posts || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const formatFollowers = (count: number) => {
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4" />
          <p className="text-muted">Loading influencer storefront...</p>
        </div>
      </div>
    );
  }

  if (error || !influencer) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="bg-rose-light border border-rose rounded-card p-8 max-w-md mx-6">
          <h2 className="font-display text-2xl text-charcoal mb-4">Storefront Not Found</h2>
          <p className="text-muted mb-6">{error}</p>
          <Button onClick={() => window.history.back()}>Go Back</Button>
        </div>
      </div>
    );
  }

  const featured = routines[0];
  const social = influencer.social_links || {};

  return (
    <div className="min-h-screen bg-cream">
      <div className="bg-white border-b border-rose-light">
        <div className="max-w-6xl mx-auto px-6 py-8">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
            <div className="flex items-center space-x-4">
              <div className="w-20 h-20 bg-rose rounded-full flex items-center justify-center overflow-hidden">
                {influencer.profiles?.avatar_url ? (
                  <Image
                    src={influencer.profiles.avatar_url}
                    alt={influencer.profiles.full_name}
                    width={80}
                    height={80}
                    className="object-cover rounded-full"
                  />
                ) : (
                  <span className="text-inverse text-2xl font-bold">
                    {influencer.profiles?.full_name?.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h1 className="font-display text-2xl text-charcoal">
                    {influencer.profiles?.full_name}
                  </h1>
                  {influencer.verified && <CheckCircle className="w-5 h-5 text-sage" />}
                </div>
                <p className="text-muted">@{influencer.handle}</p>
                <div className="flex items-center space-x-4 mt-2">
                  <span className="text-sm text-charcoal font-medium">
                    {formatFollowers(influencer.follower_count)} followers
                  </span>
                  {influencer.platform && (
                    <span className="text-sm text-muted">on {influencer.platform}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 md:ml-auto">
              {social.instagram_url && (
                <a
                  href={social.instagram_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-rose hover:underline"
                >
                  Instagram <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {social.youtube_url && (
                <a
                  href={social.youtube_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-rose hover:underline"
                >
                  YouTube <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          {influencer.bio && (
            <div className="mt-6">
              <p className="text-muted leading-relaxed max-w-3xl">{influencer.bio}</p>
            </div>
          )}

          {influencer.verified && (
            <p className="mt-4 text-xs text-muted">
              ASCI disclosure: Product links may earn {influencer.profiles?.full_name} a commission.
            </p>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <section>
              <h2 className="font-display text-2xl text-charcoal mb-4">
                Featured routine
              </h2>
              {featured ? (
                <div className="bg-white rounded-card border border-rose-light p-4 md:p-6">
                  <RoutineDisplay routine={featured} isAuthenticated={false} />
                  {featured.id && (
                    <div className="mt-4">
                      <Link
                        href={`/routine/${featured.id}`}
                        className="text-sm text-rose hover:underline"
                      >
                        Open full routine →
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white rounded-card border border-rose-light p-8 text-center">
                  <p className="text-muted mb-4">
                    {influencer.profiles?.full_name} hasn&apos;t published a routine yet.
                  </p>
                  <Link
                    href="/quiz"
                    className="inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-medium bg-rose text-inverse hover:bg-rose-dark"
                  >
                    Build your own with the free quiz
                  </Link>
                </div>
              )}
            </section>

            {routines.length > 1 && (
              <section>
                <h2 className="font-display text-xl text-charcoal mb-4">More routines</h2>
                <div className="space-y-3">
                  {routines.slice(1).map((r) => (
                    <Link
                      key={String(r.id)}
                      href={r.id ? `/routine/${r.id}` : "#"}
                      className="block bg-white rounded-card border border-rose-light p-4 hover:bg-cream transition-colors"
                    >
                      <p className="font-medium text-charcoal line-clamp-2">
                        {r.skin_summary || "Personalized routine"}
                      </p>
                      <p className="text-xs text-muted mt-2">
                        {(r.am_steps?.length || 0)} AM · {(r.pm_steps?.length || 0)} PM
                      </p>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>

          <aside className="space-y-6">
            <div className="bg-white rounded-card border border-rose-light p-6">
              <h3 className="font-medium text-charcoal mb-3">Recent posts</h3>
              {posts.length === 0 ? (
                <p className="text-sm text-muted">No community posts yet.</p>
              ) : (
                <ul className="space-y-4">
                  {posts.slice(0, 5).map((post) => (
                    <li key={post.id} className="border-b border-rose-light pb-3 last:border-0">
                      <p className="text-sm text-charcoal line-clamp-3">{post.content}</p>
                      <p className="text-xs text-muted mt-1">
                        {new Date(post.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                href="/community"
                className="inline-block mt-4 text-sm text-rose hover:underline"
              >
                Visit community →
              </Link>
            </div>

            <div className="bg-rose-light/40 rounded-card border border-rose-light p-6">
              <h3 className="font-medium text-charcoal mb-2">Try GlowAI</h3>
              <p className="text-sm text-muted mb-4">
                Get an AM/PM routine tailored to Indian skin, climate, and budget.
              </p>
              <Link
                href="/quiz"
                className="inline-flex w-full items-center justify-center rounded-full px-6 py-3 text-sm font-medium bg-rose text-inverse hover:bg-rose-dark"
              >
                Take the free quiz
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
