"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function ShelfPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [audit, setAudit] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [auditing, setAuditing] = useState(false);
  const [form, setForm] = useState({ product_name: "", brand: "", category: "" });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/shelf");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setProducts((data.products || []).filter((p: any) => p.is_active !== false));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load shelf");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !user) router.push("/auth");
    if (user) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  const add = async () => {
    if (!form.product_name.trim()) return;
    const res = await fetch("/api/shelf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Add failed");
      return;
    }
    setForm({ product_name: "", brand: "", category: "" });
    toast.success("Added");
    void load();
  };

  const runAudit = async () => {
    setAuditing(true);
    try {
      const res = await fetch("/api/shelf/audit", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audit failed");
      setAudit(data.audit);
      toast.success("Shelf audited");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Audit failed");
    } finally {
      setAuditing(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">
        <p className="text-muted">Loading shelf…</p>
      </div>
    );
  }

  const waste = audit?.waste_score ?? null;

  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-gold">Shelfie audit</p>
            <h1 className="font-display text-4xl text-charcoal">My Shelf</h1>
            <p className="mt-2 text-sm text-muted">
              Build a routine from what you already own — spot waste and conflicts.
            </p>
          </div>
          <Button onClick={() => void runAudit()} disabled={auditing || products.length === 0}>
            {auditing ? "Auditing…" : "Audit My Shelf"}
          </Button>
        </div>

        <div className="mb-6 grid gap-3 rounded-card border border-rose-light bg-white p-4 sm:grid-cols-4">
          <input
            className="rounded-2xl border border-rose-light px-3 py-2 text-sm sm:col-span-2"
            placeholder="Product name"
            value={form.product_name}
            onChange={(e) => setForm((f) => ({ ...f, product_name: e.target.value }))}
          />
          <input
            className="rounded-2xl border border-rose-light px-3 py-2 text-sm"
            placeholder="Brand"
            value={form.brand}
            onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
          />
          <Button onClick={() => void add()}>Add</Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <article
              key={p.id}
              className="rounded-card border border-rose-light bg-white p-4"
            >
              <p className="font-medium text-charcoal">{p.product_name}</p>
              <p className="text-xs text-muted">
                {p.brand || "—"} · {p.category || "uncategorized"}
              </p>
              {(p.ingredients || []).length > 0 && (
                <p className="mt-2 line-clamp-2 text-xs text-muted">
                  {(p.ingredients as string[]).slice(0, 6).join(", ")}
                </p>
              )}
            </article>
          ))}
        </div>

        {audit && (
          <section className="mt-10 space-y-6">
            <div className="flex flex-wrap items-center gap-6 rounded-card border border-rose-light bg-white p-6">
              <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-rose font-display text-3xl text-rose">
                {waste}
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-gold">
                  Shelf grade {audit.shelf_grade}
                </p>
                <h2 className="font-display text-2xl text-charcoal">
                  ₹{Number(audit.money_wasted_estimate_inr || 0).toLocaleString("en-IN")} wasted
                </h2>
                <p className="text-sm text-muted">on redundant / conflicting products</p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-card border border-rose-light bg-white p-5">
                <h3 className="font-display text-xl text-charcoal">Optimal AM</h3>
                <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm text-muted">
                  {(audit.optimal_am_routine || []).map((s: any, i: number) => (
                    <li key={i}>
                      <span className="text-charcoal">{s.product}</span> — {s.why}
                    </li>
                  ))}
                </ol>
              </div>
              <div className="rounded-card border border-rose-light bg-white p-5">
                <h3 className="font-display text-xl text-charcoal">Optimal PM</h3>
                <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm text-muted">
                  {(audit.optimal_pm_routine || []).map((s: any, i: number) => (
                    <li key={i}>
                      <span className="text-charcoal">{s.product}</span> — {s.why}
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {(audit.redundant_products || []).map((r: any, i: number) => (
              <div key={i} className="rounded-card border border-rose-light bg-white p-4 text-sm">
                <p className="font-medium text-charcoal">
                  {(r.products || []).join(" · ")}
                </p>
                <p className="text-muted">{r.reason}</p>
              </div>
            ))}

            {audit.one_product_to_buy && (
              <p className="text-sm text-charcoal">
                Only gap: {audit.one_product_to_buy.name} — {audit.one_product_to_buy.reason}{" "}
                (~₹{audit.one_product_to_buy.price_inr})
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
