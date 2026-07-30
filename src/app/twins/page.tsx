"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function TwinsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [twins, setTwins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [routine, setRoutine] = useState<any>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      await fetch("/api/twins/generate-embedding", { method: "POST" });
      const res = await fetch("/api/twins");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setTwins(data.twins || []);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to find twins");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !user) router.push("/auth");
    if (user) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  const openRoutine = async (twinId: string) => {
    setSelected(twinId);
    const res = await fetch(`/api/twins/${twinId}/routine`);
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed");
      return;
    }
    setRoutine(data.routine);
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">
        <p className="text-muted">Finding your skin twins…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="font-display text-4xl text-charcoal">Your Skin Twins</h1>
        <p className="mt-2 text-sm text-muted">
          Anonymous matches with similar skin DNA. Names stay private by default.
        </p>

        {twins.length === 0 ? (
          <div className="mt-10 rounded-card border border-rose-light bg-white p-8 text-center">
            <p className="text-muted">
              No twins yet — complete the quiz and check back as more users join.
            </p>
            <Button className="mt-4" onClick={() => router.push("/quiz")}>
              Take skin quiz
            </Button>
          </div>
        ) : (
          <div className="mt-8 space-y-4">
            {twins.map((t) => (
              <article
                key={t.twin_id}
                className="flex flex-col gap-4 rounded-card border border-rose-light bg-white p-5 sm:flex-row sm:items-center"
              >
                <div className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-full border-4 border-sage font-display text-2xl text-sage-dark">
                  {t.similarity}%
                </div>
                <div className="flex-1">
                  <h2 className="font-display text-xl text-charcoal">{t.label}</h2>
                  <p className="text-sm text-muted">{t.skinType}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {(t.concerns || []).map((c: string) => (
                      <span
                        key={c}
                        className="rounded-full bg-rose-light px-2 py-0.5 text-xs text-rose-dark"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2 text-sm text-charcoal">What worked for them</p>
                  <ul className="text-xs text-muted">
                    {(t.top_products || []).map((p: string) => (
                      <li key={p}>• {p}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-muted">{t.success_story}</p>
                </div>
                <Button variant="outline" onClick={() => void openRoutine(t.twin_id)}>
                  Follow their routine
                </Button>
              </article>
            ))}
          </div>
        )}

        {routine && selected && (
          <section className="mt-8 rounded-card border border-rose-light bg-white p-6">
            <h3 className="font-display text-2xl text-charcoal">Anonymized twin routine</h3>
            <p className="mt-2 text-sm text-muted">{routine.summary}</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-sm font-medium text-charcoal">AM</p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-sm text-muted">
                  {(routine.am || []).map((s: any, i: number) => (
                    <li key={i}>
                      {s.category}: {s.why}
                    </li>
                  ))}
                </ol>
              </div>
              <div>
                <p className="text-sm font-medium text-charcoal">PM</p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-sm text-muted">
                  {(routine.pm || []).map((s: any, i: number) => (
                    <li key={i}>
                      {s.category}: {s.why}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
