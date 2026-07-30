"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { DailyCheckIn } from "@/components/journal/DailyCheckIn";
import { toast } from "sonner";

export default function JournalPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [entries, setEntries] = useState<any[]>([]);
  const [streak, setStreak] = useState(0);
  const [todayEntry, setTodayEntry] = useState<any>(null);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [patterns, setPatterns] = useState<any>(null);
  const [showPeriod, setShowPeriod] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/journal");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setEntries(data.entries || []);
      setStreak(data.streak || 0);
      setTodayEntry(data.todayEntry);
      if (!data.todayEntry) setCheckInOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load journal");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !user) router.push("/auth");
    if (user) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  const heatmap = useMemo(() => {
    const map = new Map(entries.map((e) => [e.log_date, e.skin_rating]));
    const days: { date: string; rating: number | null }[] = [];
    const d = new Date();
    for (let i = 89; i >= 0; i--) {
      const x = new Date(d);
      x.setDate(d.getDate() - i);
      const key = x.toISOString().slice(0, 10);
      days.push({ date: key, rating: map.get(key) ?? null });
    }
    return days;
  }, [entries]);

  const runPatterns = async () => {
    const res = await fetch("/api/journal/patterns", { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Pattern analysis failed");
      return;
    }
    if (!data.patterns) {
      toast.message(data.message || "Need more entries");
      return;
    }
    setPatterns(data.patterns);
    toast.success("Sera found patterns");
  };

  const exportPdf = () => {
    window.open("/api/report/derm", "_blank");
    toast.message("Use Generate Derm Report on the dashboard for a full PDF.");
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">
        <p className="text-muted">Loading journal…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto max-w-4xl px-6 py-10">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-gold">Mood journal</p>
            <h1 className="font-display text-4xl text-charcoal">Skin check-ins</h1>
            <p className="mt-2 text-sm text-muted">
              Streak: <span className="text-rose">{streak} day{streak === 1 ? "" : "s"}</span>
              {streak >= 7 && " · Badge: Consistency Glow"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setCheckInOpen(true)}>
              {todayEntry ? "Update today" : "Today’s check-in"}
            </Button>
            <Button variant="outline" onClick={() => void runPatterns()}>
              Find patterns
            </Button>
            <Button variant="outline" onClick={exportPdf}>
              Export PDF
            </Button>
          </div>
        </div>

        <section className="rounded-card border border-rose-light bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl text-charcoal">90-day heatmap</h2>
            <label className="flex items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={showPeriod}
                onChange={(e) => setShowPeriod(e.target.checked)}
              />
              Period overlay
            </label>
          </div>
          <div className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1 sm:grid-cols-[repeat(18,minmax(0,1fr))]">
            {heatmap.map((d) => {
              const r = d.rating;
              const bg =
                r == null
                  ? "bg-cream"
                  : r >= 4
                    ? "bg-sage"
                    : r === 3
                      ? "bg-gold/70"
                      : "bg-rose";
              const period = entries.find((e) => e.log_date === d.date)?.period_day;
              return (
                <div
                  key={d.date}
                  title={`${d.date}: ${r ?? "no log"}${
                    showPeriod && period ? ` · day ${period}` : ""
                  }`}
                  className={`aspect-square rounded-sm ${bg} ${
                    showPeriod && period ? "ring-1 ring-charcoal/40" : ""
                  }`}
                />
              );
            })}
          </div>
        </section>

        {patterns && (
          <section className="mt-6 space-y-4">
            <article className="rounded-card border border-rose-light bg-white p-6">
              <h2 className="font-display text-xl text-charcoal">Monthly insight</h2>
              <p className="mt-2 text-sm text-muted">{patterns.monthly_insight}</p>
              <p className="mt-2 text-sm text-charcoal">{patterns.weekly_pattern}</p>
            </article>
            <div className="grid gap-3 md:grid-cols-2">
              {(patterns.top_triggers || []).map((t: any, i: number) => (
                <div key={i} className="rounded-card border border-rose-light bg-white p-4">
                  <p className="text-sm font-medium text-charcoal">{t.factor}</p>
                  <p className="text-xs text-muted">
                    Strength {Math.round((t.correlation_strength || 0) * 100)}%
                  </p>
                  <p className="mt-2 text-sm text-muted">{t.explanation}</p>
                </div>
              ))}
            </div>
            <ul className="rounded-card border border-rose-light bg-white p-4 text-sm text-muted">
              {(patterns.action_recommendations || []).map((a: string) => (
                <li key={a}>• {a}</li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <DailyCheckIn
        open={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        onSaved={() => void load()}
        bonusQuestion={patterns?.next_checkin_question || null}
      />
    </div>
  );
}
