"use client";

import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Routine, RoutineStep as RoutineStepType } from "@/lib/ai/recommendation-engine";
import {
  ExternalLink,
  AlertTriangle,
  Info,
  DollarSign,
  Share2,
  RefreshCw,
  Check,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";

interface RoutineDisplayProps {
  routine: Routine;
  isAuthenticated: boolean;
  onSave?: () => void;
  saveState?: "idle" | "saving" | "saved" | "error";
  saveError?: string | null;
}

// ── Shared helpers ────────────────────────────────────────────────
function formatPrice(price: number | null | undefined): string {
  const value = typeof price === "number" && Number.isFinite(price) ? price : 0;
  return `₹${value.toLocaleString("en-IN")}`;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to legacy path
    }
  }

  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function buildShareText(routine: Routine, pageUrl: string): string {
  const am = (routine.am_steps || [])
    .map(
      (s, i) =>
        `${i + 1}. ${s.step_name || "Step"} — ${s.product?.name || "Product"} (${formatPrice(s.product?.price_inr)})`
    )
    .join("\n");

  const pm = (routine.pm_steps || [])
    .map(
      (s, i) =>
        `${i + 1}. ${s.step_name || "Step"} — ${s.product?.name || "Product"} (${formatPrice(s.product?.price_inr)})`
    )
    .join("\n");

  return [
    "✨ My GlowAI Skincare Routine",
    "",
    routine.skin_summary ? `Skin summary: ${routine.skin_summary}` : null,
    "",
    "☀️ AM Routine:",
    am || "—",
    "",
    "🌙 PM Routine:",
    pm || "—",
    "",
    pageUrl ? `View / create yours: ${pageUrl}` : "Get your free routine at GlowAI",
  ]
    .filter((line) => line !== null)
    .join("\n");
}

type ShareTarget =
  | "whatsapp"
  | "telegram"
  | "twitter"
  | "facebook"
  | "messenger"
  | "copy"
  | "native";

function openShareTarget(target: ShareTarget, text: string, pageUrl: string) {
  const encodedText = encodeURIComponent(text);
  const encodedUrl = encodeURIComponent(pageUrl);
  const shortTweet = encodeURIComponent(
    `✨ My GlowAI skincare routine\n\n${pageUrl}\n\n#GlowAI #Skincare`
  );

  const urls: Record<Exclude<ShareTarget, "copy" | "native">, string> = {
    whatsapp: `https://wa.me/?text=${encodedText}`,
    telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
    twitter: `https://twitter.com/intent/tweet?text=${shortTweet}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
    messenger: `https://www.facebook.com/dialog/send?link=${encodedUrl}&app_id=&redirect_uri=${encodedUrl}`,
  };

  if (target === "copy" || target === "native") return;
  window.open(urls[target], "_blank", "noopener,noreferrer");
}

function ShareSheet({
  open,
  onClose,
  text,
  pageUrl,
  onCopied,
}: {
  open: boolean;
  onClose: () => void;
  text: string;
  pageUrl: string;
  onCopied: () => void;
}) {
  if (!open) return null;

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const options: {
    id: ShareTarget;
    label: string;
    hint: string;
    bg: string;
    icon: ReactNode;
  }[] = [
    {
      id: "whatsapp",
      label: "WhatsApp",
      hint: "Chat & status",
      bg: "bg-[#25D366]",
      icon: (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-inverse" aria-hidden>
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
        </svg>
      ),
    },
    {
      id: "telegram",
      label: "Telegram",
      hint: "Send in chat",
      bg: "bg-[#229ED9]",
      icon: (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-inverse" aria-hidden>
          <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
        </svg>
      ),
    },
    {
      id: "twitter",
      label: "X / Twitter",
      hint: "Post a tweet",
      bg: "bg-charcoal",
      icon: (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-inverse" aria-hidden>
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.727-8.835L1.254 2.25H8.08l4.253 5.622L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z" />
        </svg>
      ),
    },
    {
      id: "facebook",
      label: "Facebook",
      hint: "Share on feed",
      bg: "bg-[#1877F2]",
      icon: (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-inverse" aria-hidden>
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      ),
    },
    {
      id: "messenger",
      label: "Messenger",
      hint: "Facebook chat",
      bg: "bg-[#0084FF]",
      icon: (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-inverse" aria-hidden>
          <path d="M12 0C5.373 0 0 4.975 0 11.111c0 3.497 1.745 6.616 4.472 8.652V24l4.086-2.242c1.09.301 2.246.464 3.442.464 6.627 0 12-4.974 12-11.111C24 4.975 18.627 0 12 0zm1.193 14.963l-3.056-3.259-5.963 3.259L10.732 8.1l3.13 3.259L19.752 8.1l-6.559 6.863z" />
        </svg>
      ),
    },
    {
      id: "copy",
      label: "Copy text",
      hint: "Paste anywhere",
      bg: "bg-rose",
      icon: (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="white" strokeWidth="2" aria-hidden>
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      ),
    },
  ];

  if (canNativeShare) {
    options.push({
      id: "native",
      label: "More apps",
      hint: "Phone share sheet",
      bg: "bg-sage",
      icon: <Share2 className="w-5 h-5 text-inverse" />,
    });
  }

  const handlePick = async (id: ShareTarget) => {
    if (id === "copy") {
      const ok = await copyTextToClipboard(text);
      if (ok) {
        onCopied();
        toast.success("Routine copied — paste into Instagram, Snapchat, or any chat");
        onClose();
      } else {
        toast.error("Couldn’t copy. Please try again.");
      }
      return;
    }

    if (id === "native") {
      try {
        await navigator.share({
          title: "My GlowAI Skincare Routine",
          text,
          url: pageUrl,
        });
        toast.success("Routine shared");
        onClose();
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        toast.error("Share cancelled or unavailable");
      }
      return;
    }

    // Messenger web dialog needs an app_id; fall back to copying for chat apps
    if (id === "messenger") {
      const ok = await copyTextToClipboard(text);
      if (ok) {
        toast.success("Copied! Open Messenger and paste in a chat");
        window.open("https://www.messenger.com/", "_blank", "noopener,noreferrer");
        onClose();
      } else {
        toast.error("Couldn’t copy for Messenger");
      }
      return;
    }

    openShareTarget(id, text, pageUrl);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-charcoal/60 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share routine"
        className="w-full max-w-md rounded-t-2xl sm:rounded-card border border-rose-light bg-cream p-6 shadow-lg"
        onKeyDown={(e) => e.key === "Escape" && onClose()}
      >
        <div className="flex items-start justify-between mb-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-rose">Share</p>
            <h3 className="font-display text-2xl text-charcoal mt-1">Share your routine</h3>
            <p className="text-sm text-muted mt-1">
              Send to WhatsApp, Telegram, or any social app
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full text-muted hover:text-charcoal hover:bg-rose-light transition"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => void handlePick(opt.id)}
              className="flex items-center gap-3 rounded-card border border-rose-light bg-white/70 px-3 py-3 text-left hover:bg-white hover:border-rose transition"
            >
              <span
                className={`w-10 h-10 rounded-full ${opt.bg} flex items-center justify-center flex-shrink-0`}
              >
                {opt.icon}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-charcoal">{opt.label}</span>
                <span className="block text-xs text-muted truncate">{opt.hint}</span>
              </span>
            </button>
          ))}
        </div>

        <p className="text-xs text-muted text-center mt-5">
          Tip: use <span className="text-charcoal">Copy text</span> for Instagram DMs or Snapchat
        </p>
      </div>
    </div>
  );
}

// ── Calendar icon (inline — avoids importing a full icon set) ──────
function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

// ── ProductCard ───────────────────────────────────────────────────
type ProductCardProps = {
  product: RoutineStepType["product"];
  showPlatformBadge?: boolean;
};

function ProductCard({ product, showPlatformBadge = true }: ProductCardProps) {
  if (!product) return null;

  const platformLabel =
    product.platform === "nykaa"
      ? "Nykaa"
      : product.platform === "amazon"
      ? "Amazon India"
      : product.platform === "myntra"
      ? "Myntra"
      : product.platform || "Store";

  return (
    <div className="rounded-card bg-cream border border-rose-light p-4">
      <div className="flex justify-between items-start mb-2 gap-2">
        <div className="flex-1 min-w-0">
          <h5 className="font-medium text-charcoal text-sm leading-snug">{product.name || "Product"}</h5>
          <p className="text-xs text-muted mt-0.5">{product.brand || ""}</p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="font-medium text-charcoal text-sm">{formatPrice(product.price_inr)}</p>
          {showPlatformBadge && product.platform && (
            <span className="text-[10px] text-muted bg-rose-light px-2 py-0.5 rounded-full mt-1 inline-block capitalize">
              {platformLabel}
            </span>
          )}
        </div>
      </div>

      {product.reason && (
        <p className="text-xs font-light text-muted mb-3 leading-relaxed">
          <span className="font-normal text-charcoal">Why: </span>
          {product.reason}
        </p>
      )}

      {product.key_ingredients && product.key_ingredients.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {product.key_ingredients.slice(0, 4).map((ing: string) => (
            <span
              key={ing}
              className="text-[10px] bg-sage-light text-sage px-2 py-0.5 rounded-full"
            >
              {ing}
            </span>
          ))}
        </div>
      )}

      {product.buy_url && (
        <a
          href={product.buy_url}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="inline-flex items-center gap-1 text-xs text-rose hover:text-rose-dark transition-colors"
        >
          <span>Buy on {platformLabel}</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      )}
    </div>
  );
}

// ── RoutineStep ───────────────────────────────────────────────────
function RoutineStep({ step, stepNumber }: { step: RoutineStepType; stepNumber: number }) {
  return (
    <div className="flex gap-4">
      <div className="flex-shrink-0">
        <div className="w-9 h-9 bg-rose text-inverse rounded-full flex items-center justify-center text-sm font-medium">
          {stepNumber}
        </div>
      </div>

      <div className="flex-1 space-y-3 pb-6 border-b border-rose-light last:border-0 last:pb-0">
        <div>
          <h4 className="font-medium text-charcoal">{step.step_name}</h4>
          {step.instructions && (
            <p className="text-sm font-light text-muted mt-1 leading-relaxed">{step.instructions}</p>
          )}
        </div>

        <ProductCard product={step.product} />

        {step.budget_alternative && (
          <div className="border-l-4 border-sage-light pl-4">
            <div className="flex items-center gap-1.5 mb-2">
              <DollarSign className="w-3.5 h-3.5 text-sage" />
              <span className="text-xs font-medium text-sage uppercase tracking-wide">Budget alternative</span>
            </div>
            <ProductCard product={step.budget_alternative} showPlatformBadge={false} />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────
export function RoutineDisplay({
  routine,
  isAuthenticated,
  onSave,
  saveState = "idle",
  saveError = null,
}: RoutineDisplayProps) {
  const [shareOpen, setShareOpen] = useState(false);
  const [shareState, setShareState] = useState<"idle" | "copied">("idle");

  const pageUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/quiz`
      : "https://glowai.com/quiz";

  const shareText = useMemo(() => buildShareText(routine, pageUrl), [routine, pageUrl]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-6">
      {/* Glow character sheet header */}
      <div className="glow-card animate-fade-up overflow-hidden p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="relative soft-float">
              <div className="absolute -inset-1 rounded-full bg-rose/25 blur-md" aria-hidden />
              <Image
                src="/sera-avatar.png"
                alt="Sera"
                width={64}
                height={64}
                className="relative h-16 w-16 rounded-full border-2 border-inverse object-cover shadow-md"
              />
            </div>
            <div>
              <p className="mb-1 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-rose">
                <Sparkles className="h-3 w-3 text-gold" />
                Glow card unlocked
              </p>
              <h2 className="font-display text-2xl text-charcoal">Your skin profile</h2>
              <p className="mt-2 max-w-xl text-sm font-light leading-relaxed text-muted">
                {routine.skin_summary}
              </p>
            </div>
          </div>
          <div className="shrink-0 rounded-full border border-gold/40 bg-gold/10 px-4 py-2 text-center">
            <p className="text-[10px] uppercase tracking-[0.14em] text-gold">Rarity</p>
            <p className="font-display text-sm text-charcoal">Personal ★</p>
          </div>
        </div>
      </div>

      {/* AM Routine */}
      <div className="glow-card p-7">
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sage text-xs font-medium text-inverse shadow-[0_0_16px_rgb(var(--color-sage)/0.45)]">
            AM
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-rose">Morning</p>
            <h3 className="font-display text-xl text-charcoal">Morning Routine</h3>
          </div>
        </div>
        <div className="space-y-0">
          {(routine.am_steps || []).map((step, i) => (
            <RoutineStep key={i} step={step} stepNumber={i + 1} />
          ))}
          {(routine.am_steps || []).length === 0 && (
            <p className="text-sm text-muted">No morning steps were generated. Try again.</p>
          )}
        </div>
      </div>

      {/* PM Routine */}
      <div className="glow-card p-7">
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-rose text-xs font-medium text-inverse shadow-[0_0_16px_rgb(var(--color-rose)/0.45)]">
            PM
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-rose">Evening</p>
            <h3 className="font-display text-xl text-charcoal">Evening Routine</h3>
          </div>
        </div>
        <div className="space-y-0">
          {(routine.pm_steps || []).map((step, i) => (
            <RoutineStep key={i} step={step} stepNumber={i + 1} />
          ))}
          {(routine.pm_steps || []).length === 0 && (
            <p className="text-sm text-muted">No evening steps were generated. Try again.</p>
          )}
        </div>
      </div>

      {/* Weekly treatments */}
      {(routine.weekly_treatments || []).length > 0 && (
        <div className="glow-card p-7">
          <div className="mb-6 flex items-center gap-3">
            <CalendarIcon className="h-5 w-5 text-gold" />
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-rose">Weekly</p>
              <h3 className="font-display text-xl text-charcoal">Treatments</h3>
            </div>
          </div>
          <div className="space-y-6">
            {(routine.weekly_treatments || []).map((t, i) => (
              <div key={i} className="border-l-4 border-gold/40 pl-4">
                <div className="flex justify-between items-start mb-1 gap-2">
                  <h4 className="font-medium text-charcoal">{t.name}</h4>
                  <span className="text-xs text-muted bg-rose-light px-3 py-1 rounded-full flex-shrink-0">
                    {t.frequency}
                  </span>
                </div>
                <p className="text-sm font-light text-muted mb-3">{t.instructions}</p>
                <ProductCard product={t.product} showPlatformBadge={false} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ingredient warnings */}
      {(routine.ingredient_warnings || []).length > 0 && (
        <div className="glow-card p-7">
          <div className="mb-6 flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-rose" />
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-rose">Watch out</p>
              <h3 className="font-display text-xl text-charcoal">Important Notes</h3>
            </div>
          </div>
          <div className="space-y-4">
            {(routine.ingredient_warnings || []).map((w, i) => (
              <div
                key={i}
                className={`p-4 rounded-card ${
                  w.severity === "high"
                    ? "bg-rose-light border border-rose/30"
                    : w.severity === "medium"
                    ? "bg-gold/10 border border-gold/20"
                    : "bg-sage-light border border-sage/20"
                }`}
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className={`w-4 h-4 mt-0.5 flex-shrink-0 ${
                      w.severity === "high" ? "text-rose" : w.severity === "medium" ? "text-gold" : "text-sage"
                    }`}
                  />
                  <div>
                    <h4 className="font-medium text-charcoal text-sm mb-1">{w.title}</h4>
                    <p className="text-sm font-light text-muted">{w.description}</p>
                    {w.recommendation && (
                      <p className="text-sm text-charcoal font-medium mt-2">💡 {w.recommendation}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pro tips */}
      {(routine.pro_tips || []).length > 0 && (
        <div className="glow-card border-sage/30 p-7">
          <div className="mb-5 flex items-center gap-3">
            <Info className="h-5 w-5 text-sage" />
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-rose">Expert advice</p>
              <h3 className="font-display text-xl text-charcoal">Pro Tips</h3>
            </div>
          </div>
          <ul className="space-y-3">
            {(routine.pro_tips || []).map((tip, i) => {
              let text = "";
              if (typeof tip === "string") {
                text = tip;
              } else if (tip && typeof tip === "object") {
                const obj = tip as { tip?: string; text?: string; reason?: string };
                const main = obj.tip || obj.text || "";
                text =
                  main && obj.reason && obj.reason !== main
                    ? `${main} — ${obj.reason}`
                    : main || obj.reason || "";
              } else {
                text = String(tip ?? "");
              }
              if (!text) return null;
              return (
                <li key={i} className="flex items-start gap-3 text-sm font-light text-muted">
                  <span className="w-1.5 h-1.5 rounded-full bg-sage flex-shrink-0 mt-2" />
                  {text}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Disclaimer */}
      <p className="text-center text-xs text-muted pb-2">
        GlowAI recommendations are for informational purposes only and are not a substitute for
        professional dermatological advice.{" "}
        <Link href="/disclaimer" className="underline underline-offset-2 hover:text-charcoal">
          Learn more
        </Link>
      </p>

      {/* Actions */}
      <div className="flex flex-col items-center gap-3 pb-10">
        {saveError && (
          <p className="text-sm text-rose-dark text-center">{saveError}</p>
        )}
        {saveState === "saved" && (
          <p className="text-sm text-sage text-center">
            Routine saved{isAuthenticated ? " to your dashboard" : ""}.
          </p>
        )}
        <div className="flex flex-col sm:flex-row gap-3 justify-center w-full">
          <button
            type="button"
            onClick={onSave}
            disabled={!onSave || saveState === "saving" || saveState === "saved"}
            className="cta-sparkle rounded-full px-6 py-3 text-sm text-inverse transition hover:-translate-y-0.5 disabled:opacity-60"
          >
            {saveState === "saving"
              ? "Saving…"
              : saveState === "saved"
              ? "Saved"
              : isAuthenticated
              ? "Save to dashboard"
              : "Save my routine"}
          </button>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-rose px-6 py-3 text-sm text-charcoal hover:bg-rose-light transition"
          >
            {shareState === "copied" ? (
              <Check className="w-4 h-4 text-sage" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
            {shareState === "copied" ? "Copied!" : "Share routine"}
          </button>
          <Link
            href="/quiz"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-rose-light px-6 py-3 text-sm text-muted hover:text-charcoal transition"
          >
            <RefreshCw className="w-4 h-4" />
            Retake quiz
          </Link>
        </div>
      </div>

      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        text={shareText}
        pageUrl={pageUrl}
        onCopied={() => {
          setShareState("copied");
          window.setTimeout(() => setShareState("idle"), 2500);
        }}
      />
    </div>
  );
}
