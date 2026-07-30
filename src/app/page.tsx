import Link from "next/link";
import Image from "next/image";
import { Metadata } from "next";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  MessageCircle,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";

function SparkleField() {
  const sparks = [
    { top: "12%", left: "8%", delay: "0s" },
    { top: "22%", left: "78%", delay: "0.6s" },
    { top: "48%", left: "16%", delay: "1.1s" },
    { top: "62%", left: "88%", delay: "1.7s" },
    { top: "78%", left: "42%", delay: "0.3s" },
    { top: "34%", left: "54%", delay: "2s" },
  ];
  const petals = [
    { left: "10%", delay: "0s", duration: "11s" },
    { left: "28%", delay: "2s", duration: "13s" },
    { left: "55%", delay: "4s", duration: "12s" },
    { left: "72%", delay: "1s", duration: "14s" },
    { left: "88%", delay: "3s", duration: "12.5s" },
  ];

  return (
    <div className="sparkle-field" aria-hidden>
      {sparks.map((s, i) => (
        <span
          key={`spark-${i}`}
          className="sparkle"
          style={{ top: s.top, left: s.left, animationDelay: s.delay }}
        />
      ))}
      {petals.map((p, i) => (
        <span
          key={`petal-${i}`}
          className="petal"
          style={{
            left: p.left,
            top: "-20px",
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        />
      ))}
    </div>
  );
}

export const metadata: Metadata = {
  title: "GlowAI - Personalized Skincare Routines for Indian Skin",
  description:
    "AI-powered skincare routines built for Indian skin tones, climate, and budget. Take the free quiz, check ingredient conflicts, and get your AM/PM routine in minutes.",
  openGraph: {
    title: "GlowAI - Personalized Skincare Routines for Indian Skin",
    description:
      "AI-powered skincare routines built for Indian skin tones, climate, and budget.",
    type: "website",
  },
};

const PRODUCT_CARDS = [
  {
    icon: ClipboardList,
    title: "Skin quiz",
    body: "Two minutes of skin type, climate, budget, and concern inputs.",
    href: "/quiz",
    cta: "Start quiz",
  },
  {
    icon: ScanLine,
    title: "Ingredient scanner",
    body: "Check product combinations before layering actives together.",
    href: "/scanner",
    cta: "Scan shelf",
  },
  {
    icon: MessageCircle,
    title: "Sera chat",
    body: "Ask routine, ingredient, and habit questions from anywhere.",
    href: "/scanner",
    cta: "Ask Sera",
  },
];

const TRUST_POINTS = [
  "Built for Indian climate and skin tones",
  "No login required to try the quiz",
  "Sera runs through the Ollama architecture",
  "Medical claims are clearly bounded",
];

const ROUTINE_PREVIEW = [
  { time: "AM", step: "Cleanser", detail: "Gentle, non-stripping base" },
  { time: "AM", step: "Vitamin C", detail: "Brightening support" },
  { time: "AM", step: "SPF 50", detail: "Never skipped in routines" },
  { time: "PM", step: "Moisturizer", detail: "Barrier-first recovery" },
];

const INSIGHTS = [
  { label: "Budget", value: "Under Rs 1,500" },
  { label: "Climate", value: "Humid city" },
  { label: "Concern", value: "Acne + marks" },
];

const MARQUEE = [
  "AM / PM routines",
  "India-first products",
  "Ingredient conflict checks",
  "Sera voice chat",
  "Budget-aware picks",
  "SPF never skipped",
];

export default function HomePage() {
  return (
    <div className="overflow-x-hidden">
      {/* Anime Sera hero (image background) */}
      <section className="relative min-h-[calc(100vh-5rem)] overflow-hidden border-b border-rose-light">
        <Image
          src="/hero-sera.png"
          alt=""
          fill
          priority
          className="object-cover object-[center_20%]"
          sizes="100vw"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-cream/95 via-cream/80 to-cream/35 dark:from-cream/95 dark:via-cream/85 dark:to-cream/45"
          aria-hidden
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-cream via-transparent to-cream/30"
          aria-hidden
        />
        <SparkleField />

        <div className="relative z-10 mx-auto flex min-h-[calc(100vh-5rem)] max-w-7xl items-center px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-xl animate-fade-up">
            <p className="font-display text-5xl leading-none text-charcoal sm:text-6xl lg:text-7xl">
              Glow<span className="text-rose">AI</span>
            </p>
            <h1 className="mt-5 font-display text-3xl italic leading-tight text-charcoal sm:text-4xl">
              Soft-glow skincare, guided by Sera.
            </h1>
            <p className="mt-4 max-w-md text-base leading-7 text-muted sm:text-lg">
              Quiz, scan, and chat your way to an AM/PM plan built for Indian skin, climate, and
              budget.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/quiz"
                className="cta-sparkle inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-medium transition hover:-translate-y-0.5"
              >
                Build my routine
                <Sparkles className="h-4 w-4" />
              </Link>
              <Link
                href="/scanner"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-rose/60 bg-surface/50 px-7 py-3.5 text-sm font-medium text-charcoal backdrop-blur-sm transition hover:-translate-y-0.5 hover:bg-rose-light/70"
              >
                Check ingredients
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Marquee strip */}
      <div className="overflow-hidden border-y border-rose-light bg-surface/60 py-3">
        <div className="marquee-track gap-10 px-4">
          {[...MARQUEE, ...MARQUEE].map((item, i) => (
            <span
              key={`${item}-${i}`}
              className="inline-flex items-center gap-3 text-xs uppercase tracking-[0.2em] text-muted"
            >
              <span className="text-gold">✦</span>
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* Trust + preview */}
      <section className="border-b border-rose-light px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-start gap-12 lg:grid-cols-[1.02fr_0.98fr]">
          <div>
            <p className="section-kicker">Why GlowAI</p>
            <h2 className="mt-3 font-display text-3xl text-charcoal sm:text-4xl">
              Practical glow, not guesswork.
            </h2>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {TRUST_POINTS.map((point) => (
                <div key={point} className="flex items-start gap-2 text-sm text-muted">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative soft-float">
            <div className="beam-border">
              <div className="p-4 sm:p-5">
                <div className="rounded-[14px] bg-cream/70 p-4">
                  <div className="flex items-center justify-between border-b border-rose-light pb-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.15em] text-rose">Routine preview</p>
                      <h3 className="mt-1 font-display text-2xl text-charcoal">Combination skin</h3>
                    </div>
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-sage-light text-sage">
                      <Sun className="h-5 w-5" />
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3">
                    {ROUTINE_PREVIEW.map((item) => (
                      <div
                        key={`${item.time}-${item.step}`}
                        className="grid grid-cols-[3rem_1fr] gap-3 rounded-card border border-rose-light bg-surface/80 p-3"
                      >
                        <div className="flex h-10 items-center justify-center rounded-full bg-rose-light text-xs font-medium text-rose-dark">
                          {item.time}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-charcoal">{item.step}</p>
                          <p className="text-xs leading-5 text-muted">{item.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {INSIGHTS.map((item) => (
                      <div key={item.label} className="rounded-card bg-surface/80 p-3">
                        <p className="text-[10px] uppercase tracking-[0.12em] text-muted">
                          {item.label}
                        </p>
                        <p className="mt-1 text-xs font-medium text-charcoal">{item.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-card border border-gold/30 bg-gold/10 p-4 text-sm text-charcoal">
              <div className="flex gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
                <p>
                  GlowAI is skincare guidance, not diagnosis. Photo-based dermatologist analysis
                  remains clearly labelled until a real vision model is integrated.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="section-kicker">Core workflows</p>
            <h2 className="mt-3 font-display text-3xl text-charcoal sm:text-4xl">
              Fewer guesses. Better daily decisions.
            </h2>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {PRODUCT_CARDS.map(({ icon: Icon, title, body, href, cta }) => (
              <Link
                key={title}
                href={href}
                className="group glow-card p-6 transition hover:-translate-y-1"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-card bg-rose-light text-rose-dark transition group-hover:bg-rose group-hover:text-inverse">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-xl text-charcoal">{title}</h3>
                <p className="mt-2 min-h-[3.5rem] text-sm leading-6 text-muted">{body}</p>
                <span className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-rose">
                  {cta}
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-rose-light bg-surface/60 px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="section-kicker">Why it works</p>
            <h2 className="mt-3 font-display text-3xl text-charcoal sm:text-4xl">
              The MVP focuses on the habits people repeat.
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              "SPF is always included in morning routines.",
              "Budget and availability stay visible.",
              "Ingredient conflicts are explained in plain language.",
              "Progress photo features avoid fake medical claims.",
            ].map((item) => (
              <div key={item} className="glass-panel rounded-card p-5">
                <CheckCircle2 className="h-5 w-5 text-sage" />
                <p className="mt-3 text-sm leading-6 text-charcoal">{item}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden px-4 py-20 text-center sm:px-6 lg:px-8">
        <div className="sparkle-field" aria-hidden>
          <span className="sparkle" style={{ top: "20%", left: "18%" }} />
          <span className="sparkle" style={{ top: "40%", left: "78%", animationDelay: "0.8s" }} />
          <span className="sparkle" style={{ top: "70%", left: "48%", animationDelay: "1.4s" }} />
        </div>
        <p className="section-kicker relative">Ready</p>
        <h2 className="relative mx-auto mt-3 max-w-2xl font-display text-4xl italic text-charcoal">
          Start with your skin profile. Leave with a routine you can actually follow.
        </h2>
        <Link
          href="/quiz"
          className="cta-sparkle relative mt-8 inline-flex items-center justify-center gap-2 rounded-full px-8 py-3.5 text-sm font-medium transition hover:-translate-y-0.5"
        >
          Take the free quiz
          <Sparkles className="h-4 w-4" />
        </Link>
      </section>
    </div>
  );
}
