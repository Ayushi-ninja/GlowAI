"use client";

import { useEffect } from "react";
import Link from "next/link";

/**
 * Route-level error boundary.
 * Catches errors thrown in any page/layout within the (app) segment.
 * The global-error.tsx handles root-layout errors specifically.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[GlowAI] Page error:", error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-6 py-16">
      <div className="max-w-md text-center">
        <p className="text-[11px] uppercase tracking-[0.2em] text-rose mb-4">
          Something went wrong
        </p>
        <h2 className="font-display text-3xl text-charcoal mb-4 leading-tight">
          Oops — page error
        </h2>
        <p className="text-muted text-sm leading-relaxed mb-8">
          An error occurred while loading this page. Your data is safe. You can
          try again, or head back to the homepage.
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
    </div>
  );
}
