import Link from "next/link";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Page Not Found",
};

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-6 py-16">
      <div className="max-w-md text-center">
        {/* Big decorative number */}
        <p className="font-display text-[9rem] leading-none text-rose-light select-none" aria-hidden>
          404
        </p>
        <p className="text-[11px] uppercase tracking-[0.2em] text-rose mb-4 -mt-4">
          Page not found
        </p>
        <h1 className="font-display text-3xl text-charcoal mb-4 leading-tight">
          This page doesn&apos;t exist
        </h1>
        <p className="text-sm text-muted leading-relaxed mb-8">
          The page you&apos;re looking for may have moved or been removed.
          Head back to the homepage and start fresh.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="rounded-full bg-rose px-6 py-2.5 text-sm text-inverse hover:bg-rose-dark transition-colors hover:-translate-y-0.5"
          >
            Go home
          </Link>
          <Link
            href="/quiz"
            className="rounded-full border border-rose-light px-6 py-2.5 text-sm text-charcoal hover:bg-rose-light transition-colors"
          >
            Take the quiz
          </Link>
        </div>
      </div>
    </div>
  );
}
