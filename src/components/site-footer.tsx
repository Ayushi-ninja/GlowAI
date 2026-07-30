import Link from "next/link";
import { Sparkles } from "lucide-react";

const FOOTER_LINKS = {
  product: [
    { href: "/quiz", label: "Skin Quiz" },
    { href: "/scanner", label: "Ingredient Scanner" },
    { href: "/pro", label: "Glow Pro" },
    { href: "/community", label: "Community" },
  ],
  company: [
    { href: "/about", label: "About" },
    { href: "/privacy", label: "Privacy" },
    { href: "/terms", label: "Terms" },
    { href: "/disclaimer", label: "Disclaimer" },
  ],
} as const;

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer aria-label="Site footer" className="mt-auto border-t border-rose-light bg-cream/80">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="col-span-1 md:col-span-2">
            <Link href="/" aria-label="GlowAI home" className="mb-4 inline-flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-gold" aria-hidden />
              <span className="font-display text-2xl text-charcoal">Glow</span>
              <span className="font-display text-2xl text-rose">AI</span>
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-muted">
              Personalized skincare routines for Indian skin, powered by AI. Expert recommendations
              tailored to your skin type, concerns, and budget.
            </p>
          </div>

          <div>
            <h3 className="section-kicker mb-4">Product</h3>
            <ul className="space-y-2.5">
              {FOOTER_LINKS.product.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-sm text-muted transition-colors hover:text-charcoal"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="section-kicker mb-4">Company</h3>
            <ul className="space-y-2.5">
              {FOOTER_LINKS.company.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-sm text-muted transition-colors hover:text-charcoal"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-rose-light pt-8 sm:flex-row">
          <p className="text-sm text-muted">© {year} GlowAI. Made for Indian skin.</p>
          <p className="text-xs text-muted">
            Not a replacement for a dermatologist.{" "}
            <Link
              href="/disclaimer"
              className="underline underline-offset-2 transition-colors hover:text-charcoal"
            >
              Read disclaimer
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
