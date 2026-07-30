"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";
import { EyeOff, Eye, Pencil, Trash2, Plus } from "lucide-react";

interface AdminPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  is_published: boolean;
  published_at: string | null;
  updated_at?: string;
  author?: string;
}

export default function BlogAdminPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [posts, setPosts] = useState<AdminPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [busySlug, setBusySlug] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/blog/posts?admin=1&limit=50");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load posts");
      setPosts(data.posts || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/auth");
      return;
    }
    if (user) void load();
  }, [user, authLoading, router, load]);

  const setPublished = async (slug: string, is_published: boolean) => {
    setBusySlug(slug);
    try {
      const res = await fetch(`/api/blog/posts/${slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_published }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      toast.success(is_published ? "Published" : "Unpublished");
      setPosts((prev) =>
        prev.map((p) =>
          p.slug === slug
            ? {
                ...p,
                is_published: data.post.is_published,
                published_at: data.post.published_at,
              }
            : p
        )
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusySlug(null);
    }
  };

  const hardDelete = async (slug: string) => {
    if (!window.confirm(`Permanently delete “${slug}”? This cannot be undone.`)) {
      return;
    }
    setBusySlug(slug);
    try {
      const res = await fetch(`/api/blog/posts/${slug}?hard=1`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      toast.success("Post deleted");
      setPosts((prev) => prev.filter((p) => p.slug !== slug));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusySlug(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">
        <div className="animate-pulse text-center">
          <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-rose" />
          <p className="text-muted">Loading blog admin…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto max-w-4xl px-6 py-12">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-gold">Glow Pro</p>
            <h1 className="mt-1 font-display text-3xl text-charcoal">Blog admin</h1>
            <p className="mt-2 text-sm text-muted">
              Publish, unpublish, or delete articles. Drafts stay hidden from the public blog.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/blog">
              <Button variant="outline">View blog</Button>
            </Link>
            <Link href="/blog/compose">
              <Button className="inline-flex items-center gap-2">
                <Plus className="h-4 w-4" />
                New article
              </Button>
            </Link>
          </div>
        </div>

        {posts.length === 0 ? (
          <div className="rounded-card border border-rose-light bg-white p-10 text-center">
            <h2 className="font-display text-2xl text-charcoal">No posts yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              Write your first article, or apply migration 009_blog_posts.sql if the table is missing.
            </p>
            <Link href="/blog/compose">
              <Button className="mt-6">Compose</Button>
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {posts.map((post) => (
              <li
                key={post.id}
                className="flex flex-col gap-3 rounded-card border border-rose-light bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-display text-xl text-charcoal">
                      {post.title}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs ${
                        post.is_published
                          ? "bg-sage-light text-sage-dark"
                          : "bg-rose-light text-rose-dark"
                      }`}
                    >
                      {post.is_published ? "Published" : "Draft"}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">{post.excerpt}</p>
                  <p className="mt-2 text-xs text-muted">
                    {post.category} · /{post.slug}
                    {post.published_at
                      ? ` · ${new Date(post.published_at).toLocaleDateString("en-IN")}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-shrink-0 flex-wrap gap-2">
                  <Link href={`/blog/${post.slug}`}>
                    <Button variant="outline" size="sm" className="inline-flex items-center gap-1">
                      <Pencil className="h-3.5 w-3.5" />
                      View
                    </Button>
                  </Link>
                  <Link href={`/blog/compose?slug=${encodeURIComponent(post.slug)}`}>
                    <Button variant="outline" size="sm">
                      Edit
                    </Button>
                  </Link>
                  {post.is_published ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busySlug === post.slug}
                      onClick={() => void setPublished(post.slug, false)}
                      className="inline-flex items-center gap-1"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      Unpublish
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={busySlug === post.slug}
                      onClick={() => void setPublished(post.slug, true)}
                      className="inline-flex items-center gap-1"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Publish
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busySlug === post.slug}
                    onClick={() => void hardDelete(post.slug)}
                    className="inline-flex items-center gap-1 text-rose"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
