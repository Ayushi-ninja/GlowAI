"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type Dupe = {
  name: string;
  brand: string;
  price_inr: number;
  match_score: number;
  key_actives: string[];
  difference: string;
  where_to_buy: string;
  buy_url: string;
  money_saved_inr: number;
};

type Result = {
  original: { name: string; price_inr: number; key_actives: string[] };
  dupes: Dupe[];
  best_dupe: string;
  formulation_verdict: string;
};

function DupesInner() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState("");
  const [budget, setBudget] = useState(999);
  const [suggestions, setSuggestions] = useState<{ name: string; brand?: string }[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);

  const search = useCallback(async (name: string) => {
    if (!name.trim()) return;
    setLoading(true);
    setSuggestions([]);
    try {
      const res = await fetch("/api/dupes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productName: name, budget_inr: budget }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      setResult(json as Result);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }, [budget]);

  useEffect(() => {
    const q = searchParams.get("q");
    if (q) {
      setQuery(q);
      void search(q);
    }
  }, [searchParams, search]);

  useEffect(() => {
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(() => {
      void fetch(`/api/dupes?q=${encodeURIComponent(query)}`)
        .then((r) => r.json())
        .then((d) => setSuggestions(d.suggestions || []));
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  const bestSave = result?.dupes?.[0]?.money_saved_inr ?? 0;

  const share = async () => {
    if (!result) return;
    const text = `I found a ${result.best_dupe} dupe on GlowAI and save ₹${bestSave}!\n${result.formulation_verdict}`;
    await navigator.clipboard.writeText(text);
    toast.success("Savings card copied");
  };

  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto max-w-4xl px-6 py-10">
        <p className="text-sm text-muted">
          <Link href="/dashboard" className="hover:text-charcoal">
            Dashboard
          </Link>{" "}
          / Dupes
        </p>
        <h1 className="mt-2 font-display text-4xl text-charcoal">Dupe Finder</h1>
        <p className="mt-2 text-sm text-muted">
          Indian-market alternatives with match scores — powered by Sera.
        </p>

        <div className="relative mt-8">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter any product name"
            className="w-full rounded-full border border-rose-light bg-white px-5 py-3 text-sm"
            onKeyDown={(e) => e.key === "Enter" && search(query)}
          />
          {suggestions.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full rounded-card border border-rose-light bg-white shadow-sm">
              {suggestions.map((s) => (
                <li key={s.name}>
                  <button
                    type="button"
                    className="block w-full px-4 py-2 text-left text-sm hover:bg-cream"
                    onClick={() => {
                      setQuery(s.name);
                      void search(s.name);
                    }}
                  >
                    {s.name}
                    {s.brand ? (
                      <span className="text-muted"> · {s.brand}</span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="text-sm text-muted">
            Budget ₹
            <input
              type="number"
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="ml-2 w-24 rounded-lg border border-rose-light bg-white px-2 py-1"
            />
          </label>
          <Button onClick={() => search(query)} disabled={loading}>
            {loading ? "Searching…" : "Find dupes"}
          </Button>
        </div>

        {result && (
          <div className="mt-10 space-y-6">
            <div className="rounded-card border border-gold/40 bg-white p-5 text-center">
              <p className="text-sm text-muted">You save</p>
              <p className="font-display text-4xl text-sage-dark">₹{bestSave}</p>
              <p className="mt-1 text-xs text-muted">Best: {result.best_dupe}</p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <article className="rounded-card border border-rose-light bg-white p-5">
                <h2 className="font-display text-xl">Original</h2>
                <p className="mt-2 font-medium">{result.original?.name}</p>
                <p className="text-sm text-muted">₹{result.original?.price_inr}</p>
                <p className="mt-2 text-xs text-muted">
                  {(result.original?.key_actives || []).join(" · ")}
                </p>
              </article>
              <div className="space-y-3">
                {(result.dupes || []).map((d) => (
                  <article
                    key={d.name}
                    className="rounded-card border border-rose-light bg-white p-4"
                  >
                    <div className="flex justify-between gap-2">
                      <div>
                        <p className="font-medium">{d.name}</p>
                        <p className="text-xs text-muted">
                          {d.brand} · ₹{d.price_inr} · {d.where_to_buy}
                        </p>
                      </div>
                      <p className="text-sm text-sage-dark">Save ₹{d.money_saved_inr}</p>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-rose-light">
                      <div
                        className="h-full bg-sage"
                        style={{ width: `${Math.min(100, d.match_score)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-muted">{d.match_score}% match</p>
                    <p className="mt-2 text-xs text-muted">{d.difference}</p>
                    <div className="mt-3 flex gap-2">
                      {d.buy_url && (
                        <a
                          href={d.buy_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-rose underline"
                        >
                          Buy
                        </a>
                      )}
                      <button
                        type="button"
                        className="text-xs text-charcoal underline"
                        onClick={() => toast.success("Dupe noted — add from shelf audit")}
                      >
                        Add dupe to routine
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <section className="rounded-card border border-rose-light bg-white p-5">
              <h2 className="font-display text-xl">Ingredient comparison</h2>
              <table className="mt-3 w-full text-left text-sm">
                <thead>
                  <tr className="text-muted">
                    <th className="py-1">Product</th>
                    <th>Actives</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-2">{result.original?.name}</td>
                    <td>{(result.original?.key_actives || []).join(", ")}</td>
                  </tr>
                  {(result.dupes || []).map((d) => (
                    <tr key={d.name}>
                      <td className="py-2">{d.name}</td>
                      <td>{(d.key_actives || []).join(", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-4 text-sm text-muted">{result.formulation_verdict}</p>
              <Button className="mt-4" variant="outline" onClick={share}>
                Share this dupe
              </Button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

export default function DupesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-cream">
          <p className="text-muted">Loading Dupe Finder…</p>
        </div>
      }
    >
      <DupesInner />
    </Suspense>
  );
}
