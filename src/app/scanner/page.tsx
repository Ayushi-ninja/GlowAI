"use client";

import { useState } from "react";
import { IngredientScanner } from "@/lib/ai/ingredient-scanner";
import type { ScannerResult } from "@/lib/ai/ingredient-scanner";
import { useSera } from "@/hooks/useSera";
import { LabelScanner } from "@/components/scanner/LabelScanner";

type ProductField = { name: string; brand: string };

type ApiResponse = {
  result?: ScannerResult;
  rateLimit?: { tier: string; scans: number; limit: number };
  error?: string;
  upsell?: string;
};

const SEVERITY_CONFIG = {
  none: { bg: "bg-sage-light", border: "border-sage/30", text: "text-sage", label: "Safe", dot: "bg-sage" },
  caution: { bg: "bg-gold/10", border: "border-gold/30", text: "text-gold", label: "Caution", dot: "bg-gold" },
  high: { bg: "bg-rose-light", border: "border-rose/30", text: "text-rose-dark", label: "Conflict", dot: "bg-rose" },
} as const;

function SafetyScoreBadge({ score }: { score: number }) {
  const pct = (score / 10) * 100;
  const color = score >= 8 ? "#7A9E87" : score >= 5 ? "#B8935A" : "#C9847A";
  const label = score >= 8 ? "Safe to use" : score >= 5 ? "Use with care" : "High risk";

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-24 h-24">
        <svg viewBox="0 0 36 36" className="w-24 h-24 -rotate-90">
          <circle cx="18" cy="18" r="15.9" fill="none" stroke="#F2DDD9" strokeWidth="3" />
          <circle
            cx="18" cy="18" r="15.9" fill="none"
            stroke={color} strokeWidth="3" strokeLinecap="round"
            strokeDasharray={`${pct} 100`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-2xl text-charcoal">{score}</span>
          <span className="text-[10px] text-muted">/ 10</span>
        </div>
      </div>
      <span className="text-xs uppercase tracking-[0.15em]" style={{ color }}>{label}</span>
    </div>
  );
}

function ConflictCard({ conflict }: { conflict: ScannerResult["conflicts"][0] }) {
  const cfg = SEVERITY_CONFIG[conflict.severity];
  return (
    <div className={`rounded-card border ${cfg.bg} ${cfg.border} p-5`}>
      <div className="flex items-start gap-3">
        <span className={`mt-1 flex-shrink-0 w-2.5 h-2.5 rounded-full ${cfg.dot}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h4 className="font-medium text-charcoal">{conflict.title}</h4>
            <span className={`text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.border} ${cfg.text}`}>
              {cfg.label}
            </span>
          </div>
          <p className="text-sm font-light text-muted leading-relaxed">{conflict.explanation}</p>
          {conflict.recommendation && (
            <p className="mt-2 text-sm text-charcoal font-medium">💡 {conflict.recommendation}</p>
          )}
          {conflict.involved_products.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {conflict.involved_products.map((p) => (
                <span key={p} className="text-xs bg-white/70 border border-rose-light/60 px-2 py-1 rounded-full text-muted">
                  {p}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function LayeringList({ steps, label }: { steps: ScannerResult["am_order"]; label: string }) {
  if (!steps?.length) return null;
  return (
    <div>
      <p className="text-[11px] uppercase tracking-[0.2em] text-rose mb-3">{label}</p>
      <ol className="space-y-3">
        {steps.map((s) => (
          <li key={s.step_number} className="flex gap-3 items-start">
            <span className="flex-shrink-0 w-7 h-7 rounded-full bg-rose-light text-rose-dark text-xs flex items-center justify-center font-medium">
              {s.step_number}
            </span>
            <div>
              <p className="text-sm font-medium text-charcoal">{s.product_name}</p>
              {s.wait_time && (
                <p className="text-xs text-muted mt-0.5">⏱ Wait {s.wait_time} before next step</p>
              )}
              {s.notes && <p className="text-xs text-muted mt-0.5">{s.notes}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function ScannerResults({ data, onShare }: { data: ApiResponse; onShare: () => void }) {
  const result = data.result;
  const rateLimit = data.rateLimit;

  if (!result) return null;

  const highConflicts = result.conflicts.filter((c) => c.severity === "high");
  const cautionConflicts = result.conflicts.filter((c) => c.severity === "caution");
  const safeItems = result.conflicts.filter((c) => c.severity === "none");

  return (
    <div className="mt-10 space-y-6">
      {/* Rate limit ribbon */}
      {rateLimit && rateLimit.limit !== Infinity && (
        <p className="text-center text-xs text-muted">
          {rateLimit.scans} of {rateLimit.limit} free scans used today
          {" · "}
          <a href="/pro" className="text-rose hover:underline underline-offset-2">Upgrade for unlimited</a>
        </p>
      )}

      {/* Score + summary row */}
      <div className="rounded-card border border-rose-light bg-white/70 p-6 flex flex-col sm:flex-row items-center gap-6">
        <SafetyScoreBadge score={result.overall_safety_score} />
        <div className="flex-1 text-center sm:text-left">
          <h2 className="font-display text-2xl text-charcoal mb-1">Analysis complete</h2>
          <p className="text-sm font-light text-muted">
            {highConflicts.length > 0
              ? `Found ${highConflicts.length} high-risk conflict${highConflicts.length > 1 ? "s" : ""}${cautionConflicts.length > 0 ? ` and ${cautionConflicts.length} caution${cautionConflicts.length > 1 ? "s" : ""}` : ""}.`
              : cautionConflicts.length > 0
              ? `No high-risk conflicts, but ${cautionConflicts.length} caution${cautionConflicts.length > 1 ? "s" : ""} to review.`
              : safeItems.length > 0
              ? "These products appear safe to use together."
              : "Your combination looks good — no major conflicts detected."}
          </p>
          <button
            type="button"
            onClick={onShare}
            className="mt-3 inline-flex items-center gap-1.5 text-xs uppercase tracking-wide text-rose hover:text-rose-dark transition"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8M16 6l-4-4-4 4M12 2v13"/></svg>
            Share result
          </button>
        </div>
      </div>

      {/* Conflicts */}
      {result.conflicts.length > 0 && (
        <div className="space-y-3">
          <p className="text-[11px] uppercase tracking-[0.2em] text-rose">
            Conflicts &amp; notes ({result.conflicts.length})
          </p>
          {result.conflicts.map((c, i) => (
            <ConflictCard key={i} conflict={c} />
          ))}
        </div>
      )}

      {/* Layering order */}
      {(result.am_order?.length > 0 || result.pm_order?.length > 0) && (
        <div className="rounded-card border border-rose-light bg-white/70 p-6 grid sm:grid-cols-2 gap-8">
          <LayeringList steps={result.am_order} label="AM layering order" />
          <LayeringList steps={result.pm_order} label="PM layering order" />
        </div>
      )}

      {/* Skin-type warnings */}
      {result.skin_type_warnings?.length > 0 && (
        <div className="rounded-card border border-gold/20 bg-gold/5 p-5 space-y-2">
          <p className="text-[11px] uppercase tracking-[0.2em] text-gold">Skin-type notes</p>
          <ul className="space-y-1.5">
            {result.skin_type_warnings.map((w, i) => (
              <li key={i} className="flex gap-2 text-sm font-light text-charcoal">
                <span className="text-gold flex-shrink-0">•</span>
                {w}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* General tips */}
      {result.general_tips?.length > 0 && (
        <div className="rounded-card border border-sage-light bg-sage-light/30 p-5 space-y-2">
          <p className="text-[11px] uppercase tracking-[0.2em] text-sage">Pro tips</p>
          <ul className="space-y-1.5">
            {result.general_tips.map((t, i) => (
              <li key={i} className="flex gap-2 text-sm font-light text-charcoal">
                <span className="text-sage flex-shrink-0">✓</span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Disclaimer */}
      <p className="text-center text-xs text-muted pb-4">
        GlowAI analysis is for informational purposes only and is not a substitute for professional dermatological advice.
      </p>
    </div>
  );
}

export default function ScannerPage() {
  const [products, setProducts] = useState<ProductField[]>([
    { name: "", brand: "" },
    { name: "", brand: "" },
  ]);
  const [response, setResponse] = useState<ApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  
  const { scanProducts } = useSera();

  const canAdd = products.length < 6;
  const canRemove = products.length > 2;

  const update = (idx: number, key: keyof ProductField, value: string) => {
    setProducts((prev) => prev.map((p, i) => (i === idx ? { ...p, [key]: value } : p)));
  };

  const addRow = () => {
    if (!canAdd) return;
    setProducts((prev) => [...prev, { name: "", brand: "" }]);
  };

  const removeRow = (idx: number) => {
    if (!canRemove) return;
    setProducts((prev) => prev.filter((_, i) => i !== idx));
  };

  const submit = async () => {
    setError(null);
    setResponse(null);
    setLoading(true);

    const payload = {
      products: products
        .map((p) => ({ name: p.name.trim(), brand: p.brand.trim() }))
        .filter((p) => p.name && p.brand),
    };

    if (payload.products.length < 2) {
      setError("Add at least two products with name and brand filled in.");
      setLoading(false);
      return;
    }

    try {
      const scanData = await scanProducts(payload.products);

      if (!scanData) {
        setError("Something went wrong. Please try again.");
        return;
      }

      setResponse({ result: scanData as ScannerResult });
    } catch {
      setError("Network error — please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async () => {
    if (!response?.result) return;

    // Build a mock ScannerInput for the summary helper
    const productNames = products
      .filter((p) => p.name && p.brand)
      .map((p) => `${p.name} by ${p.brand}`);

    const summary = IngredientScanner.generateShareableSummary(response.result);

    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard API unavailable (e.g., non-secure context)
      prompt("Copy this text to share your results:", summary);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      {/* Page header */}
      <div className="mb-10">
        <p className="text-[11px] uppercase tracking-[0.2em] text-rose">Ingredient conflict scanner</p>
        <h1 className="mt-3 font-display text-4xl text-charcoal">Are your products fighting each other?</h1>
        <p className="mt-4 text-sm font-light text-muted max-w-xl">
          Enter up to 6 products you own or plan to buy. We&apos;ll check for dangerous ingredient
          interactions, suggest the correct layering order, and flag anything that doesn&apos;t suit your skin.
          No login required.
        </p>
      </div>

      {/* Copied feedback */}
      {copied && (
        <div className="mb-4 rounded-card bg-sage-light border border-sage/30 px-4 py-3 text-sm text-sage text-center">
          Results copied to clipboard — share away!
        </div>
      )}

      {/* Rate-limit upsell */}
      {response?.error && response.upsell && (
        <div className="mb-6 rounded-card border border-rose-light bg-rose-light/40 p-6 text-center">
          <p className="font-medium text-charcoal mb-1">{response.error}</p>
          <p className="text-sm font-light text-muted mb-4">{response.upsell}</p>
          <a href="/pro" className="rounded-full bg-rose text-inverse px-6 py-2.5 text-sm hover:bg-rose-dark transition">
            Upgrade to Glow Pro
          </a>
        </div>
      )}

      {/* Product inputs */}
      <div className="space-y-4">
        {products.map((p, idx) => (
          <div
            key={idx}
            className="grid gap-3 rounded-card border border-rose-light bg-white/70 p-4 sm:grid-cols-[1fr_1fr_auto]"
          >
            <label className="block">
              <span className="mb-1 block text-[10px] uppercase tracking-wide text-muted">Product name</span>
              <input
                className="w-full rounded-full border border-rose-light/80 bg-cream px-4 py-2 text-sm text-charcoal outline-none focus:ring-2 focus:ring-rose/30"
                value={p.name}
                placeholder="e.g. Niacinamide 10% Serum"
                onChange={(e) => update(idx, "name", e.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] uppercase tracking-wide text-muted">Brand</span>
              <input
                className="w-full rounded-full border border-rose-light/80 bg-cream px-4 py-2 text-sm text-charcoal outline-none focus:ring-2 focus:ring-rose/30"
                value={p.brand}
                placeholder="e.g. The Ordinary"
                onChange={(e) => update(idx, "brand", e.target.value)}
              />
            </label>
            <div className="flex items-end justify-end">
              <button
                type="button"
                onClick={() => removeRow(idx)}
                disabled={!canRemove}
                className="text-xs uppercase tracking-wide text-muted underline-offset-4 hover:text-rose hover:underline disabled:opacity-30 transition"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Actions row */}
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={addRow}
          disabled={!canAdd}
          className="rounded-full border border-rose px-4 py-2 text-sm text-charcoal hover:bg-rose-light transition disabled:opacity-40"
        >
          + Add another product
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={loading}
          className="rounded-full bg-rose px-6 py-2.5 text-sm text-inverse hover:bg-rose-dark transition disabled:opacity-60"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <span className="inline-block w-3.5 h-3.5 border-2 border-cream/40 border-t-cream rounded-full animate-spin" />
              Scanning…
            </span>
          ) : (
            "Run scanner"
          )}
        </button>
      </div>

      {/* Inline error */}
      {error && (
        <p className="mt-6 text-sm text-rose-dark">{error}</p>
      )}

      {/* Results */}
      {response && !response.error && (
        <ScannerResults data={response} onShare={handleShare} />
      )}

      <div className="mt-12 border-t border-rose-light pt-10">
        <LabelScanner />
      </div>
    </div>
  );
}
