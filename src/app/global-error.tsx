"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log to observability tool (PostHog, Sentry, etc.) when available
    console.error("[GlowAI] Unhandled global error:", error);
  }, [error]);

  return (
    <html lang="en-IN">
      <body className="bg-cream min-h-screen flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          <p className="text-[11px] uppercase tracking-[0.2em] text-rose mb-4">
            Something went wrong
          </p>
          <h1 className="font-display text-4xl text-charcoal mb-4 leading-tight">
            Unexpected error
          </h1>
          <p className="text-muted text-sm leading-relaxed mb-8">
            Something unexpected happened on our end. Your skin data is safe —
            this is a display issue. Try refreshing or go back to the homepage.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="rounded-full bg-rose px-6 py-2.5 text-sm text-inverse hover:bg-rose-dark transition-colors"
            >
              Try again
            </button>
            <Link
              href="/"
              className="rounded-full border border-rose-light px-6 py-2.5 text-sm text-charcoal hover:bg-rose-light transition-colors"
            >
              Go home
            </Link>
          </div>
          {process.env.NODE_ENV !== "production" && error?.message && (
            <details className="mt-8 text-left border border-rose-light rounded-xl p-4">
              <summary className="text-xs text-muted cursor-pointer">
                Error details (dev only)
              </summary>
              <pre className="mt-2 text-xs text-red-600 overflow-auto whitespace-pre-wrap break-words">
                {error.message}
                {error.stack && `\n\n${error.stack}`}
              </pre>
            </details>
          )}
        </div>
      </body>
    </html>
  );
}
