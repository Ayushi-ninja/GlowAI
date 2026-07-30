"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { SkinClock, type BioEvent, type ClockSlot } from "@/components/routine/SkinClock";
import { toast } from "sonner";

export default function ClockPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [schedule, setSchedule] = useState<ClockSlot[]>([]);
  const [bios, setBios] = useState<BioEvent[]>([]);
  const [wakeTime, setWakeTime] = useState("07:00");
  const [sleepTime, setSleepTime] = useState("23:00");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) router.push("/auth?next=/clock");
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user) return;
    void fetch("/api/clock")
      .then((r) => r.json())
      .then((d) => {
        setSchedule(d.optimal_schedule || []);
        setBios(d.biological_events || []);
        if (d.wake_time) setWakeTime(String(d.wake_time).slice(0, 5));
        if (d.sleep_time) setSleepTime(String(d.sleep_time).slice(0, 5));
      });
  }, [user]);

  const generate = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/clock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wakeTime, sleepTime }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      setSchedule(json.optimal_schedule || []);
      setBios(json.biological_events || []);
      toast.success("Skin clock updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">
        <p className="text-muted">Loading…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto max-w-3xl px-6 py-10">
        <p className="text-sm text-muted">
          <Link href="/dashboard" className="hover:text-charcoal">
            Dashboard
          </Link>{" "}
          / Skin Clock
        </p>
        <h1 className="mt-2 font-display text-4xl text-charcoal">Skin Clock</h1>
        <p className="mt-2 text-sm text-muted">
          Align products with sebum peaks, cell renewal, and your sleep schedule.
        </p>

        <div className="mt-6 flex flex-wrap items-end gap-4">
          <label className="text-sm">
            Wake
            <input
              type="time"
              value={wakeTime}
              onChange={(e) => setWakeTime(e.target.value)}
              className="mt-1 block rounded-lg border border-rose-light bg-white px-3 py-2"
            />
          </label>
          <label className="text-sm">
            Sleep
            <input
              type="time"
              value={sleepTime}
              onChange={(e) => setSleepTime(e.target.value)}
              className="mt-1 block rounded-lg border border-rose-light bg-white px-3 py-2"
            />
          </label>
          <Button onClick={generate} disabled={loading}>
            {loading ? "Optimizing…" : "Optimize with Sera"}
          </Button>
        </div>

        <div className="mt-8">
          <SkinClock schedule={schedule} biologicalEvents={bios} />
        </div>
      </div>
    </div>
  );
}
