"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type DreamsPayload = {
  images: string[];
  descriptions: string[];
};

export default function DreamsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<DreamsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [slider, setSlider] = useState(50);
  const shareRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push("/auth?next=/dreams");
  }, [user, authLoading, router]);

  const loadLatest = async () => {
    const res = await fetch("/api/dreams");
    const json = await res.json();
    if (res.ok && json.images?.length) setData(json);
  };

  useEffect(() => {
    if (user) void loadLatest();
  }, [user]);

  const generate = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dreams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routineId: "latest" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Generation failed");
      setData(json);
      toast.success("Your skin journey is ready");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  const share = async () => {
    const text = `My GlowAI skin journey — 90-day prediction via Sera Dreams`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "GlowAI Sera Dreams", text, url: window.location.href });
        return;
      } catch {
        /* fall through */
      }
    }
    await navigator.clipboard.writeText(`${text}\n${window.location.href}`);
    toast.success("Share link copied");
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">
        <p className="text-muted">Loading…</p>
      </div>
    );
  }

  const cards = [
    { label: "30 days", img: data?.images[0], desc: data?.descriptions[0] },
    { label: "60 days", img: data?.images[1], desc: data?.descriptions[1] },
    { label: "90 days", img: data?.images[2], desc: data?.descriptions[2] },
  ];
  const day90 = data?.images[2];
  const current = data?.images[0];

  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <p className="text-sm text-muted">
          <Link href="/dashboard" className="hover:text-charcoal">
            Dashboard
          </Link>{" "}
          / Dreams
        </p>
        <h1 className="mt-2 font-display text-4xl text-charcoal">
          Your Skin&apos;s Future
        </h1>
        <p className="mt-2 max-w-xl text-sm text-muted">
          Sera predicts texture changes at 30, 60, and 90 days — visualized as
          clinical close-ups (no face leaves your device narrative; images are
          generative textures).
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={generate} disabled={loading}>
            {loading ? "Sera is dreaming…" : "Generate journey"}
          </Button>
          {data && (
            <Button variant="outline" onClick={share}>
              Share my skin journey
            </Button>
          )}
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {cards.map((c) => (
            <article
              key={c.label}
              className="overflow-hidden rounded-card border border-rose-light bg-white"
            >
              <div className="aspect-square bg-rose-light/40">
                {c.img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={c.img}
                    alt={`${c.label} texture`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-muted">
                    {loading ? "Generating…" : "Not generated yet"}
                  </div>
                )}
              </div>
              <div className="p-4">
                <h2 className="font-display text-xl text-charcoal">{c.label}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {c.desc || "Generate to see Sera’s prediction."}
                </p>
              </div>
            </article>
          ))}
        </div>

        {current && day90 && (
          <section className="mt-12">
            <h2 className="font-display text-2xl text-charcoal">
              Current vs 90-day
            </h2>
            <div className="relative mt-4 aspect-[16/10] overflow-hidden rounded-card border border-rose-light">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={day90}
                alt="90 day"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${slider}%` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={current}
                  alt="current"
                  className="h-full max-w-none object-cover"
                  style={{ width: `${10000 / Math.max(slider, 1)}%`, maxWidth: "none" }}
                />
              </div>
              <input
                type="range"
                min={5}
                max={95}
                value={slider}
                onChange={(e) => setSlider(Number(e.target.value))}
                className="absolute bottom-4 left-1/2 z-10 w-2/3 -translate-x-1/2"
                aria-label="Compare current and 90-day"
              />
            </div>
          </section>
        )}

        {data && (
          <div
            ref={shareRef}
            className="mt-12 rounded-card border border-gold/40 bg-white p-8 text-center shadow-sm"
          >
            <p className="font-display text-3xl text-charcoal">GlowAI</p>
            <p className="mt-2 text-sm text-muted">My skin journey with Sera Dreams</p>
            <p className="mt-4 text-xs uppercase tracking-widest text-gold">
              Watermark · GlowAI
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
