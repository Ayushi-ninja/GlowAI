"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { Calendar, User, Settings, Plus, ChevronRight, AlertCircle } from "lucide-react";
import { createBrowserClient } from "@/lib/supabase";
import { AdaptiveRoutineCard } from "@/components/routine/AdaptiveRoutineCard";
import { DermReport } from "@/components/dashboard/DermReport";
import { DailyCheckIn } from "@/components/journal/DailyCheckIn";
import { NextGenFeatures } from "@/components/dashboard/NextGenFeatures";

// ── Types ──────────────────────────────────────────────────────────
interface SavedRoutine {
  id: string;
  skin_summary: string;
  am_routine?: any[];
  pm_routine?: any[];
  am_steps?: any[];
  pm_steps?: any[];
  weekly_treatments: any[];
  created_at?: string;
  generated_at?: string;
}

interface SkinProfile {
  skin_type: string;
  concerns: string[];
  skin_tone: string;
  age: number;
  climate: string;
  budget: string;
  allergies: string[];
}

// ── Skeleton ────────────────────────────────────────────────────────
function RoutineSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      {[1, 2].map((i) => (
        <div key={i} className="border border-rose-light rounded-card p-4">
          <div className="flex justify-between mb-2">
            <div className="h-4 w-32 bg-rose-light rounded" />
            <div className="h-3 w-20 bg-rose-light/60 rounded" />
          </div>
          <div className="h-3 w-full bg-rose-light/60 rounded mb-1" />
          <div className="h-3 w-2/3 bg-rose-light/60 rounded" />
        </div>
      ))}
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [routines, setRoutines] = useState<SavedRoutine[]>([]);
  const [skinProfile, setSkinProfile] = useState<SkinProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [checkInOpen, setCheckInOpen] = useState(false);

  const supabase = createBrowserClient();

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/");
      return;
    }
    if (user) fetchUserData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  const fetchUserData = async () => {
    if (!user) return;
    setFetchError(null);
    setLoading(true);
    try {
      // Prefer generated_at (glowai_core); fall back to created_at (mvp schema)
      let routinesRes = await supabase
        .from("routines")
        .select("*")
        .eq("user_id", user.id)
        .order("generated_at", { ascending: false });

      if (routinesRes.error) {
        routinesRes = await supabase
          .from("routines")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });
      }

      if (routinesRes.error) {
        // Last resort: no order
        routinesRes = await supabase
          .from("routines")
          .select("*")
          .eq("user_id", user.id);
      }

      if (routinesRes.error) {
        throw new Error(routinesRes.error.message || "Routines fetch failed");
      }

      const profileRes = await supabase
        .from("skin_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      setRoutines(routinesRes.data ?? []);
      setSkinProfile(profileRes.data ?? null);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Unknown error";
      console.error("[Dashboard] fetchUserData failed:", msg);
      setFetchError(
        "We had trouble loading your data. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // ── Loading ────────────────────────────────────────────────────────
  if (authLoading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4" />
          <p className="text-muted">Loading your dashboard…</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const displayName =
    user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? "there";

  return (
    <div className="min-h-screen bg-cream">
      <div className="max-w-6xl mx-auto px-6 py-8">

        {/* ── Header ─────────────────────────────────────────── */}
        <div className="mb-8">
          <h1 className="font-display text-4xl text-charcoal mb-2">
            Welcome back, {displayName}!
          </h1>
          <p className="text-muted">
            Manage your skincare routines and track your progress
          </p>
        </div>

        {/* ── Fetch error banner ───────────────────────────────── */}
        {fetchError && (
          <div className="mb-6 flex items-start gap-3 rounded-card bg-rose-light border border-rose/30 p-4">
            <AlertCircle className="w-5 h-5 text-rose-dark flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-charcoal font-medium mb-1">
                Couldn&apos;t load your dashboard
              </p>
              <p className="text-sm text-muted">{fetchError}</p>
              <button
                type="button"
                onClick={fetchUserData}
                className="mt-2 text-xs text-rose hover:text-rose-dark underline underline-offset-2 transition-colors"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* ── Main content ──────────────────────────────────── */}
          <div className="lg:col-span-2 space-y-8">

            {/* Quick Actions */}
            <div className="bg-white rounded-card border border-rose-light p-6">
              <h2 className="font-display text-xl text-charcoal mb-4">
                Quick Actions
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Link
                  href="/quiz"
                  className="flex items-center justify-between rounded-full bg-rose px-5 py-3 text-sm text-inverse hover:bg-rose-dark transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Plus className="w-4 h-4" />
                    Create New Routine
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/timeline"
                  className="flex items-center justify-between rounded-full border border-rose-light px-5 py-3 text-sm text-charcoal hover:bg-cream"
                >
                  My Skin Timeline
                  <ChevronRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setCheckInOpen(true)}
                  className="flex items-center justify-between rounded-full border border-rose-light px-5 py-3 text-left text-sm text-charcoal hover:bg-cream"
                >
                  Today’s Check-in
                  <ChevronRight className="w-4 h-4" />
                </button>
                <Link
                  href="/shelf"
                  className="flex items-center justify-between rounded-full border border-rose-light px-5 py-3 text-sm text-charcoal hover:bg-cream"
                >
                  Audit My Shelf
                  <ChevronRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/twins"
                  className="flex items-center justify-between rounded-full border border-rose-light px-5 py-3 text-sm text-charcoal hover:bg-cream"
                >
                  Find My Skin Twins
                  <ChevronRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/scanner"
                  className="flex items-center justify-between rounded-full border border-rose px-5 py-3 text-sm text-rose hover:bg-rose-light"
                >
                  Label / conflict scanner
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <AdaptiveRoutineCard city="Delhi" />

            <NextGenFeatures />

            {/* Saved Routines */}
            <div className="bg-white rounded-card border border-rose-light p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="font-display text-xl text-charcoal">
                  Your Routines
                </h2>
                <span className="text-sm text-muted bg-rose-light px-3 py-1 rounded-full">
                  {loading ? "…" : routines.length} saved
                </span>
              </div>

              {loading ? (
                <RoutineSkeleton />
              ) : routines.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-12 h-12 bg-rose-light rounded-full mx-auto mb-3 flex items-center justify-center">
                    <Calendar className="w-6 h-6 text-rose" />
                  </div>
                  <p className="text-muted mb-4">
                    You haven&apos;t created any routines yet
                  </p>
                  <Link
                    href="/quiz"
                    className="inline-flex items-center justify-center rounded-full bg-rose px-6 py-3 text-sm text-inverse hover:bg-rose-dark transition-colors"
                  >
                    Create Your First Routine
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {routines.map((routine) => {
                    const amCount =
                      routine.am_steps?.length || routine.am_routine?.length || 0;
                    const pmCount =
                      routine.pm_steps?.length || routine.pm_routine?.length || 0;
                    const savedAt = routine.generated_at || routine.created_at;
                    return (
                      <Link
                        key={routine.id}
                        href={`/routine/${routine.id}`}
                        className="block border border-rose-light rounded-card p-4 hover:bg-cream hover:-translate-y-0.5 hover:shadow-sm transition-all"
                      >
                        <div className="flex justify-between items-start mb-2">
                          <h3 className="font-medium text-charcoal">
                            Personalized Routine
                          </h3>
                          <span className="text-xs text-muted">
                            {savedAt
                              ? new Date(savedAt).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })
                              : ""}
                          </span>
                        </div>
                        <p className="text-sm text-muted line-clamp-2">
                          {routine.skin_summary || "Your personalized skincare routine"}
                        </p>
                        <div className="flex gap-4 mt-3 text-xs text-muted">
                          <span>{amCount} AM steps</span>
                          <span>{pmCount} PM steps</span>
                          {(routine.weekly_treatments?.length || 0) > 0 && (
                            <span>{routine.weekly_treatments.length} treatments</span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ── Sidebar ───────────────────────────────────────── */}
          <div className="space-y-6">

            {/* Skin Profile card */}
            <div className="bg-white rounded-card border border-rose-light p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-rose rounded-full flex items-center justify-center flex-shrink-0">
                  <User className="w-6 h-6 text-inverse" />
                </div>
                <div>
                  <h3 className="font-medium text-charcoal">Skin Profile</h3>
                  <p className="text-sm text-muted">
                    {skinProfile ? "Last updated recently" : "No profile yet"}
                  </p>
                </div>
              </div>

              {skinProfile ? (
                <dl className="space-y-2">
                  {(
                    [
                      ["Skin Type", skinProfile.skin_type],
                      ["Concerns", (skinProfile.concerns?.length || 0) + " tracked"],
                      ["Budget", skinProfile.budget],
                      ["Climate", skinProfile.climate],
                    ] as [string, string][]
                  ).map(([label, value]) => (
                    <div key={label} className="flex justify-between text-sm">
                      <dt className="text-muted">{label}:</dt>
                      <dd className="text-charcoal capitalize">{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-muted">
                  Complete the skin quiz to build your profile.
                </p>
              )}

              <Link
                href="/quiz"
                className="mt-4 inline-flex items-center justify-center w-full rounded-full border border-rose px-4 py-2 text-xs text-rose hover:bg-rose-light transition-colors"
              >
                {skinProfile ? "Update Profile" : "Take the Quiz"}
              </Link>
            </div>

            <DermReport />

            {/* Settings card */}
            <div className="bg-white rounded-card border border-rose-light p-6">
              <div className="flex items-center gap-3 mb-4">
                <Settings className="w-5 h-5 text-muted flex-shrink-0" />
                <h3 className="font-medium text-charcoal">Settings</h3>
              </div>
              <div className="space-y-2">
                {[
                  {
                    label: "Notification Preferences",
                    href: "/dashboard/notifications",
                  },
                  { label: "Privacy Settings", href: "/privacy" },
                  { label: "Account", href: "/dashboard" },
                ].map(({ label, href }) => (
                  <Link
                    key={label}
                    href={href}
                    className="block w-full text-left text-sm text-muted hover:text-charcoal transition-colors py-1"
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </div>

            {/* Pro upsell */}
            <div className="bg-gradient-to-br from-rose to-rose-dark rounded-card p-6 text-inverse">
              <h3 className="font-display text-xl mb-2">Upgrade to Glow Pro</h3>
              <p className="text-sm opacity-90 mb-4">
                Photo progress tracking, unlimited AI chat, and exclusive features
                — all for ₹199/month.
              </p>
              <Link
                href="/pro"
                className="inline-flex items-center justify-center w-full rounded-full bg-sage px-6 py-3 text-sm text-inverse hover:bg-sage-dark transition-colors"
              >
                See Glow Pro
              </Link>
            </div>
          </div>
        </div>
      </div>

      <DailyCheckIn
        open={checkInOpen}
        onClose={() => setCheckInOpen(false)}
      />
    </div>
  );
}
