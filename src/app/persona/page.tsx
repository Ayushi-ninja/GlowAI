"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type PersonaResult = {
  persona: string;
  confidence?: number;
  description?: string;
  primary_trait?: string;
  secondary_trait?: string;
  communication_style_instructions?: string;
  evidence?: string[];
  retake_available_in_days?: number;
  cached?: boolean;
};

const LABELS: Record<string, string> = {
  minimalist: "The Minimalist",
  researcher: "The Researcher",
  anxious_overcleaner: "The Anxious Overcleaner",
  inconsistent: "The Inconsistent Glow",
  product_hoarder: "The Product Hoarder",
  budget_optimizer: "The Budget Optimizer",
  trend_chaser: "The Trend Chaser",
  natural_purist: "The Natural Purist",
};

export default function PersonaPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [result, setResult] = useState<PersonaResult | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) router.push("/auth?next=/persona");
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user) return;
    void fetch("/api/persona/detect")
      .then((r) => r.json())
      .then((d) => {
        if (d.persona) {
          setResult(d);
          setFlipped(true);
        }
      });
  }, [user]);

  const detect = async (force = false) => {
    setLoading(true);
    setFlipped(false);
    try {
      if (force) {
        // Force retake by posting with empty signals; server may still gate 30 days
      }
      const res = await fetch("/api/persona/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      setResult(json);
      setTimeout(() => setFlipped(true), 400);
      toast.success(json.cached ? "Persona still active" : "Persona revealed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  const share = async () => {
    const name = result ? LABELS[result.persona] || result.persona : "My persona";
    const text = `I'm ${name} on GlowAI — Sera adapts how she talks to me.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "My GlowAI Skin Persona", text });
        return;
      } catch {
        /* ignore */
      }
    }
    await navigator.clipboard.writeText(text);
    toast.success("Copied share text");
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
      <div className="mx-auto max-w-2xl px-6 py-10">
        <p className="text-sm text-muted">
          <Link href="/dashboard" className="hover:text-charcoal">
            Dashboard
          </Link>{" "}
          / Persona
        </p>
        <h1 className="mt-2 font-display text-4xl text-charcoal">Skin Persona</h1>
        <p className="mt-2 text-sm text-muted">
          Sera learns how you behave — then adapts every reply.
        </p>

        <div className="perspective mt-10 flex justify-center" style={{ perspective: 1200 }}>
          <motion.div
            animate={{ rotateY: flipped ? 180 : 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="relative h-72 w-full max-w-md"
            style={{ transformStyle: "preserve-3d" }}
          >
            <div
              className="absolute inset-0 flex flex-col items-center justify-center rounded-card border border-rose-light bg-white p-6"
              style={{ backfaceVisibility: "hidden" }}
            >
              <p className="font-display text-2xl text-charcoal">Ready to reveal?</p>
              <Button className="mt-6" onClick={() => detect()} disabled={loading}>
                {loading ? "Sera is reading you…" : "Detect my persona"}
              </Button>
            </div>
            <div
              className="absolute inset-0 flex flex-col items-center justify-center rounded-card border border-gold/50 bg-gradient-to-br from-cream to-rose-light p-6 text-center"
              style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
            >
              <p className="text-xs uppercase tracking-widest text-gold">Your persona</p>
              <p className="mt-2 font-display text-3xl text-charcoal">
                {result ? LABELS[result.persona] || result.persona : "—"}
              </p>
              <p className="mt-3 text-sm text-muted">{result?.description}</p>
              <p className="mt-4 text-xs text-muted">GlowAI watermark</p>
            </div>
          </motion.div>
        </div>

        {result && flipped && (
          <div className="mt-10 space-y-6">
            <section className="rounded-card border border-rose-light bg-white p-5">
              <h2 className="font-display text-xl">Why Sera thinks this</h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
                {(result.evidence || []).map((e) => (
                  <li key={e}>{e}</li>
                ))}
                {!result.evidence?.length && (
                  <li>
                    Traits: {result.primary_trait} · {result.secondary_trait}
                  </li>
                )}
              </ul>
            </section>
            <section className="rounded-card border border-rose-light bg-white p-5">
              <h2 className="font-display text-xl">How Sera will talk to you</h2>
              <p className="mt-2 text-sm text-muted">
                {result.communication_style_instructions}
              </p>
            </section>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={share}>
                Share persona card
              </Button>
              <Button
                variant="outline"
                onClick={() => detect(true)}
                disabled={!!result.retake_available_in_days && result.retake_available_in_days > 0}
              >
                {result.retake_available_in_days
                  ? `Retake in ${result.retake_available_in_days}d`
                  : "Retake"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
