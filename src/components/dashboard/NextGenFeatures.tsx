"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { isAfterDark } from "@/lib/after-dark";
import { SeraOracle } from "@/components/SeraOracle";
import { VoiceStressCard } from "@/components/dashboard/VoiceStressCard";

const SeraSees = dynamic(
  () => import("@/components/ai/SeraSees").then((m) => m.SeraSees),
  { ssr: false, loading: () => <p className="text-sm text-muted">Loading camera…</p> }
);

export function NextGenFeatures() {
  const [oracleOpen, setOracleOpen] = useState(false);
  const [oracle, setOracle] = useState<Record<string, unknown> | null>(null);
  const [night, setNight] = useState(false);
  const [dupeQ, setDupeQ] = useState("");

  useEffect(() => {
    setNight(isAfterDark());
    const id = window.setInterval(() => setNight(isAfterDark()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    void fetch("/api/oracle")
      .then((r) => r.json())
      .then((d) => {
        const o = d.oracle || null;
        if (o) setOracle(o);
        // Auto-open Sunday mornings
        const now = new Date();
        if (now.getDay() === 0 && now.getHours() < 12 && o) {
          setOracleOpen(true);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      {night && (
        <div className="rounded-card border border-rose-light bg-rose-light/40 px-4 py-3 text-sm text-charcoal">
          After Dark — Sera is in gentler night mode (chat only; site colors stay the same).
        </div>
      )}

      <div className="rounded-card border border-rose-light bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-charcoal">Your Glow Oracle</h2>
            <p className="text-sm text-muted">Weekly forecast · always here</p>
          </div>
          <button
            type="button"
            onClick={() => setOracleOpen(true)}
            className="rounded-full bg-charcoal px-4 py-2 text-sm text-inverse"
          >
            Open oracle
          </button>
        </div>
        {oracle?.mantra ? (
          <p className="mt-3 font-display text-lg text-charcoal">
            {String(oracle.mantra)}
          </p>
        ) : (
          <p className="mt-3 text-sm text-muted">
            Your poetic week-ahead reading appears here.
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/dreams"
          className="flex items-center justify-between rounded-full border border-rose-light px-5 py-3 text-sm text-charcoal hover:bg-cream"
        >
          Sera Dreams
          <ChevronRight className="h-4 w-4" />
        </Link>
        <Link
          href="/persona"
          className="flex items-center justify-between rounded-full border border-rose-light px-5 py-3 text-sm text-charcoal hover:bg-cream"
        >
          My Persona
          <ChevronRight className="h-4 w-4" />
        </Link>
        <Link
          href="/clock"
          className="flex items-center justify-between rounded-full border border-rose-light px-5 py-3 text-sm text-charcoal hover:bg-cream"
        >
          Skin Clock
          <ChevronRight className="h-4 w-4" />
        </Link>
        <Link
          href="/dupes"
          className="flex items-center justify-between rounded-full border border-rose-light px-5 py-3 text-sm text-charcoal hover:bg-cream"
        >
          Dupe Finder
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (dupeQ.trim()) {
            window.location.href = `/dupes?q=${encodeURIComponent(dupeQ.trim())}`;
          }
        }}
      >
        <input
          value={dupeQ}
          onChange={(e) => setDupeQ(e.target.value)}
          placeholder="Find a dupe…"
          className="flex-1 rounded-full border border-rose-light bg-white px-4 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-full bg-rose px-4 py-2 text-sm text-inverse"
        >
          Search
        </button>
      </form>

      <SeraSees compact />
      <VoiceStressCard />

      <SeraOracle
        open={oracleOpen}
        onClose={() => setOracleOpen(false)}
        oracle={
          oracle
            ? {
                oracle_text: String(oracle.oracle_text || ""),
                forecast: (oracle.forecast as Array<{ day: string; rating: number }>) || [],
                warning: String(oracle.warning || ""),
                celebration: String(oracle.celebration || ""),
                mantra: String(oracle.mantra || ""),
                tip: String(oracle.tip || ""),
              }
            : null
        }
      />
    </div>
  );
}
