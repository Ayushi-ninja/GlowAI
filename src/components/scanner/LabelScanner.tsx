"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

function parseIngredients(raw: string): string[] {
  const cleaned = raw
    .replace(/\b(ingredients?|inci|aqua\/water)\b[:\s]*/gi, "")
    .replace(/\d+(\.\d+)?%/g, "")
    .replace(/[•·|]/g, ",");

  return cleaned
    .split(/[,;\n]+/)
    .map((s) => s.replace(/[^a-zA-Z0-9\-\s\/()]/g, "").trim())
    .filter((s) => s.length >= 3 && s.length <= 60)
    .slice(0, 80);
}

type Analysis = {
  overall_score?: number;
  verdict?: string;
  hero_ingredients?: { name: string; benefit: string; rating: string }[];
  concerning_ingredients?: { name: string; concern: string; severity: string }[];
  routine_conflicts?: { ingredient: string; conflicts_with: string; fix: string }[];
  plain_english_summary?: string;
  recommendation?: string;
};

export function LabelScanner() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [ocrText, setOcrText] = useState("");
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [busy, setBusy] = useState<"idle" | "ocr" | "sera">("idle");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [productName, setProductName] = useState("");

  const onFile = async (file: File) => {
    setAnalysis(null);
    setPreview(URL.createObjectURL(file));
    setBusy("ocr");
    try {
      const Tesseract = (await import("tesseract.js")).default;
      const result = await Tesseract.recognize(file, "eng", {
        logger: () => {},
      });
      const text = result.data.text || "";
      setOcrText(text);
      const parsed = parseIngredients(text);
      setIngredients(parsed);
      if (!parsed.length) {
        toast.error("Couldn’t find ingredients — try a clearer photo");
        setBusy("idle");
        return;
      }
      toast.success(`Found ${parsed.length} ingredients`);
      await runAnalysis(parsed);
    } catch (e) {
      console.error(e);
      toast.error("OCR failed");
      setBusy("idle");
    }
  };

  const runAnalysis = async (list: string[]) => {
    setBusy("sera");
    try {
      const res = await fetch("/api/scanner/label", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredients: list,
          product_name: productName || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed");
      setAnalysis(data.analysis);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Analysis failed");
    } finally {
      setBusy("idle");
    }
  };

  const addToShelf = async () => {
    try {
      const res = await fetch("/api/shelf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_name: productName || "Label-scanned product",
          ingredients,
          category: "scanned",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      toast.success("Added to your shelf");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    }
  };

  const score = analysis?.overall_score ?? 0;
  const scoreColor =
    score >= 75 ? "text-sage-dark" : score >= 50 ? "text-gold" : "text-rose";

  return (
    <div className="space-y-6">
      <div className="rounded-card border border-rose-light bg-white p-6">
        <h2 className="font-display text-2xl text-charcoal">Ingredient label scanner</h2>
        <p className="mt-2 text-sm text-muted">
          OCR runs in your browser (Tesseract.js). Sera scores ingredients for your skin.
        </p>
        <input
          className="mt-4 w-full rounded-2xl border border-rose-light px-4 py-2 text-sm"
          placeholder="Product name (optional)"
          value={productName}
          onChange={(e) => setProductName(e.target.value)}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onFile(f);
          }}
        />
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={() => fileRef.current?.click()} disabled={busy !== "idle"}>
            {busy === "ocr"
              ? "Reading label…"
              : busy === "sera"
                ? "Sera analyzing…"
                : "Capture / upload label"}
          </Button>
          {ingredients.length > 0 && busy === "idle" && (
            <Button variant="outline" onClick={() => void runAnalysis(ingredients)}>
              Re-analyze
            </Button>
          )}
        </div>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="Label preview"
            className="mt-4 max-h-56 rounded-2xl object-cover"
          />
        )}
      </div>

      {ingredients.length > 0 && (
        <div className="rounded-card border border-rose-light bg-white p-6">
          <h3 className="font-medium text-charcoal">Detected ingredients</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {ingredients.slice(0, 40).map((ing) => (
              <span
                key={ing}
                className="rounded-full bg-cream px-2.5 py-1 text-xs text-muted"
              >
                {ing}
              </span>
            ))}
          </div>
          {ocrText && (
            <details className="mt-4 text-xs text-muted">
              <summary>Raw OCR text</summary>
              <pre className="mt-2 whitespace-pre-wrap">{ocrText.slice(0, 1200)}</pre>
            </details>
          )}
        </div>
      )}

      {analysis && (
        <div className="rounded-card border border-rose-light bg-white p-6">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            <div
              className={`flex h-28 w-28 flex-shrink-0 items-center justify-center rounded-full border-4 border-rose-light font-display text-3xl ${scoreColor}`}
            >
              {score}
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-gold">
                {analysis.verdict} · {analysis.recommendation}
              </p>
              <p className="mt-2 text-sm text-charcoal">
                {analysis.plain_english_summary}
              </p>
            </div>
          </div>

          <div className="mt-6">
            <p className="text-sm font-medium text-charcoal">Hero ingredients</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(analysis.hero_ingredients || []).map((h) => (
                <span
                  key={h.name}
                  className="rounded-full bg-sage-light px-3 py-1 text-xs text-sage-dark"
                  title={h.benefit}
                >
                  {h.name}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <p className="text-sm font-medium text-charcoal">Concerning</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(analysis.concerning_ingredients || []).map((c) => (
                <span
                  key={c.name}
                  className={`rounded-full px-3 py-1 text-xs ${
                    c.severity === "high"
                      ? "bg-rose text-inverse"
                      : "bg-rose-light text-rose-dark"
                  }`}
                  title={c.concern}
                >
                  {c.name}
                </span>
              ))}
            </div>
          </div>

          {(analysis.routine_conflicts || []).length > 0 && (
            <ul className="mt-4 space-y-2 text-sm text-muted">
              {analysis.routine_conflicts!.map((c, i) => (
                <li key={i} className="rounded-xl bg-cream px-3 py-2">
                  <span className="text-charcoal">{c.ingredient}</span> vs{" "}
                  {c.conflicts_with} — {c.fix}
                </li>
              ))}
            </ul>
          )}

          <Button className="mt-6" onClick={() => void addToShelf()}>
            Add to my shelf
          </Button>
        </div>
      )}
    </div>
  );
}
