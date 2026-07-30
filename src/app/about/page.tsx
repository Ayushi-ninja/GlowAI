import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About GlowAI",
  description: "Learn about GlowAI — India's first AI-powered skincare platform built specifically for Indian skin tones, climate, and budget.",
};

export default function AboutPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <p className="text-[11px] uppercase tracking-[0.2em] text-rose mb-4">About</p>
      <h1 className="font-display text-4xl text-charcoal mb-6 leading-tight">
        Built for Indian skin, by people who get it.
      </h1>
      <div className="prose prose-sm max-w-none text-muted space-y-4 leading-relaxed">
        <p>
          GlowAI was born from a simple frustration: every skincare app and
          influencer recommendation was designed for Western skin tones,
          Western climates, and Western wallets.
        </p>
        <p>
          Indian skin spans Fitzpatrick types III–VI and faces humidity, dust,
          hard water, and UV intensity that most skincare databases simply do
          not account for. Products recommended &quot;for South Asians&quot; are often
          not available here, or cost three times more on import.
        </p>
        <p>
          GlowAI fixes this. Our AI is trained on dermatology literature
          covering South Asian skin, and our product catalog is hand-curated
          from Nykaa, Amazon India, and Myntra — with real INR prices and
          direct buy links.
        </p>
        <p>
          We are a small team of engineers and skincare enthusiasts building
          in public. If you have feedback, email us at{" "}
          <a href="mailto:hello@glowai.com" className="text-rose hover:text-rose-dark underline underline-offset-2">
            hello@glowai.com
          </a>.
        </p>
      </div>
      <div className="mt-10">
        <Link
          href="/quiz"
          className="rounded-full bg-rose px-8 py-3 text-sm text-inverse hover:bg-rose-dark transition-colors"
        >
          Try GlowAI free →
        </Link>
      </div>
    </div>
  );
}
