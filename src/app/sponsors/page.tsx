"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Building, Plus, Target, TrendingUp } from "lucide-react";
import { toast } from "sonner";

interface Campaign {
  id: string;
  brand_name: string;
  title: string;
  description?: string;
  package_type: string;
  budget: number;
  start_date: string;
  end_date: string;
  status: string;
  created_at: string;
}

interface SponsorPackage {
  id: string;
  name: string;
  price: number;
  duration?: string;
  description?: string;
}

const FALLBACK_PACKAGES: SponsorPackage[] = [
  { id: "starter", name: "Starter", price: 25000 },
  { id: "growth", name: "Growth", price: 75000 },
  { id: "premium", name: "Premium", price: 200000 },
  { id: "enterprise", name: "Enterprise", price: 500000 },
];

export default function SponsorsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [packages, setPackages] = useState<SponsorPackage[]>(FALLBACK_PACKAGES);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    brand_name: "",
    title: "",
    description: "",
    package_type: "starter",
    budget: 25000,
    start_date: "",
    end_date: "",
  });

  const load = async () => {
    try {
      const [campaignsRes, packagesRes] = await Promise.all([
        fetch("/api/sponsors/campaigns"),
        fetch("/api/sponsors/packages"),
      ]);

      const campaignsData = await campaignsRes.json();
      if (campaignsRes.ok && campaignsData.success) {
        setCampaigns(campaignsData.campaigns || []);
      }

      const packagesData = await packagesRes.json();
      if (packagesRes.ok && packagesData.success && packagesData.packages?.length) {
        const mapped: SponsorPackage[] = packagesData.packages.map(
          (p: { id: string; name: string; price: number; duration?: string; description?: string }) => ({
            id: p.id,
            name: p.name.replace(/\s*Package$/i, ""),
            price: Number(p.price) || 0,
            duration: p.duration,
            description: p.description,
          })
        );
        setPackages(mapped);
        setForm((f) => {
          const match = mapped.find((p) => p.id === f.package_type) || mapped[0];
          return match
            ? { ...f, package_type: match.id, budget: match.price }
            : f;
        });
      }
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/");
      return;
    }
    if (user) void load();
  }, [user, authLoading, router]);

  const createCampaign = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/sponsors/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Create failed");
      toast.success("Campaign drafted");
      setShowForm(false);
      setCampaigns((prev) => [data.campaign, ...prev]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Create failed");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">
        <div className="animate-pulse text-center">
          <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-rose" />
          <p className="text-muted">Loading sponsor portal…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-4xl text-charcoal">Brand Partnerships</h1>
            <p className="mt-2 text-muted">
              Create sponsorship campaign drafts and track them in one place.
            </p>
          </div>
          <Button onClick={() => setShowForm(true)} className="inline-flex items-center gap-2">
            <Plus className="h-4 w-4" />
            New campaign
          </Button>
        </div>

        <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-card border border-rose-light bg-white p-6 text-center">
            <Target className="mx-auto mb-2 h-7 w-7 text-rose" />
            <div className="text-2xl font-bold text-charcoal">{campaigns.length}</div>
            <div className="text-sm text-muted">Your campaigns</div>
          </div>
          <div className="rounded-card border border-rose-light bg-white p-6 text-center">
            <TrendingUp className="mx-auto mb-2 h-7 w-7 text-sage" />
            <div className="text-2xl font-bold text-charcoal">
              {campaigns.filter((c) => c.status === "active").length}
            </div>
            <div className="text-sm text-muted">Active</div>
          </div>
          <div className="rounded-card border border-rose-light bg-white p-6 text-center">
            <Building className="mx-auto mb-2 h-7 w-7 text-gold" />
            <div className="text-2xl font-bold text-charcoal">
              ₹{campaigns.reduce((s, c) => s + Number(c.budget || 0), 0).toLocaleString("en-IN")}
            </div>
            <div className="text-sm text-muted">Total planned budget</div>
          </div>
        </div>

        {campaigns.length === 0 ? (
          <div className="rounded-card border border-rose-light bg-white p-10 text-center">
            <Building className="mx-auto mb-4 h-10 w-10 text-rose" />
            <h2 className="font-display text-2xl text-charcoal">No campaigns yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              Draft a package from the live sponsor catalog. Apply migrations 007 and 010 if create
              fails.
            </p>
            <Button className="mt-6" onClick={() => setShowForm(true)}>
              Create your first campaign
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {campaigns.map((c) => (
              <article
                key={c.id}
                className="rounded-card border border-rose-light bg-white p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-muted">{c.brand_name}</p>
                    <h3 className="mt-1 font-display text-xl text-charcoal">{c.title}</h3>
                  </div>
                  <span className="rounded-full bg-sage-light px-2.5 py-1 text-xs text-sage-dark">
                    {c.status}
                  </span>
                </div>
                {c.description && (
                  <p className="mt-3 line-clamp-3 text-sm text-muted">{c.description}</p>
                )}
                <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted">
                  <span className="rounded-full bg-rose-light px-2 py-1 text-rose-dark">
                    {c.package_type}
                  </span>
                  <span>₹{Number(c.budget).toLocaleString("en-IN")}</span>
                  <span>
                    {c.start_date} → {c.end_date}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/60 p-4 backdrop-blur-sm"
          onClick={() => setShowForm(false)}
          role="presentation"
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-rose-light bg-surface p-6"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <h2 className="font-display text-2xl text-charcoal">New campaign</h2>
            <div className="mt-5 space-y-3">
              <input
                className="w-full rounded-2xl border border-rose-light px-4 py-3 text-sm"
                placeholder="Brand name"
                value={form.brand_name}
                onChange={(e) => setForm((f) => ({ ...f, brand_name: e.target.value }))}
              />
              <input
                className="w-full rounded-2xl border border-rose-light px-4 py-3 text-sm"
                placeholder="Campaign title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
              <textarea
                className="w-full resize-none rounded-2xl border border-rose-light px-4 py-3 text-sm"
                rows={3}
                placeholder="Description"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
              <select
                className="w-full rounded-2xl border border-rose-light px-4 py-3 text-sm"
                value={form.package_type}
                onChange={(e) => {
                  const pkg = packages.find((p) => p.id === e.target.value);
                  setForm((f) => ({
                    ...f,
                    package_type: e.target.value,
                    budget: pkg?.price ?? f.budget,
                  }));
                }}
              >
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — ₹{p.price.toLocaleString("en-IN")}
                    {p.duration ? ` (${p.duration})` : ""}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  className="rounded-2xl border border-rose-light px-4 py-3 text-sm"
                  value={form.start_date}
                  onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
                />
                <input
                  type="date"
                  className="rounded-2xl border border-rose-light px-4 py-3 text-sm"
                  value={form.end_date}
                  onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))}
                />
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button
                className="flex-1"
                disabled={
                  saving || !form.brand_name || !form.title || !form.start_date || !form.end_date
                }
                onClick={() => void createCampaign()}
              >
                {saving ? "Saving…" : "Create draft"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
