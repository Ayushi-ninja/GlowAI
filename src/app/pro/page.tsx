"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Crown, CheckCircle, Star, ArrowRight, MessageCircle, X } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

// ── Static data ────────────────────────────────────────────────────
interface Plan {
  id: string;
  name: string;
  price: number;
  period: string;
  perMonth?: string;
  savings?: string;
  popular?: boolean;
  features: string[];
}

const PLANS: Plan[] = [
  {
    id: "pro_monthly",
    name: "Monthly",
    price: 199,
    period: "month",
    features: [
      "Unlimited AI routine generations",
      "Skin photo progress tracker",
      "Advanced ingredient scanner",
      "Unlimited community posts",
      "Ad-free experience",
      "Priority support",
      "Early access to new features",
    ],
  },
  {
    id: "pro_yearly",
    name: "Yearly",
    price: 1499,
    period: "year",
    perMonth: "₹125/month",
    savings: "Save 37%",
    popular: true,
    features: [
      "Everything in Monthly",
      "Exclusive dermatologist Q&A",
      "Advanced skin analytics dashboard",
      "Personalised product alerts",
      "Priority feature requests",
    ],
  },
];

const COMPARISON_ROWS = [
  { feature: "AI Skin Quiz", free: true, pro: true },
  { feature: "Basic Routine Generation", free: "3 / month", pro: "Unlimited" },
  { feature: "Ingredient Scanner", free: "3 / day", pro: "Unlimited" },
  { feature: "Skin Photo Progress Tracker", free: false, pro: true },
  { feature: "Advanced Analytics", free: false, pro: true },
  { feature: "Dermatologist Q&A", free: false, pro: true },
  { feature: "Priority Support", free: false, pro: true },
  { feature: "Ad-Free Experience", free: false, pro: true },
];

const TESTIMONIALS = [
  {
    quote: "The skin photo tracker is amazing! I can actually see my progress over time, and the AI insights are spot on for my skin type.",
    name: "Priya S.",
    city: "Delhi",
    initial: "P",
  },
  {
    quote: "Worth every rupee! The unlimited routine generations and dermatologist Q&A helped me solve my acne issues completely.",
    name: "Arun M.",
    city: "Mumbai",
    initial: "A",
  },
  {
    quote: "As a skincare enthusiast, the advanced analytics and personalised recommendations are exactly what I needed.",
    name: "Sofia K.",
    city: "Bangalore",
    initial: "S",
  },
];

// ── Helpers ────────────────────────────────────────────────────────
function Cell({ value }: { value: boolean | string }) {
  if (value === true) return <CheckCircle className="w-5 h-5 text-sage mx-auto" aria-label="Included" />;
  if (value === false) return <X className="w-4 h-4 text-muted mx-auto" aria-label="Not included" />;
  return <span className="text-sm text-muted">{value}</span>;
}

// ── Page ────────────────────────────────────────────────────────────
export default function ProPage() {
  const { user, isPro, loading: authLoading, refreshProfile } = useAuth();
  const [checkoutPlanId, setCheckoutPlanId] = useState<string | null>(null);
  const WHATSAPP_NUMBER = "918085301856"; // India country code 91 + 10-digit number

  const handleWhatsApp = (plan: Plan) => {
    const planLabel = `${plan.name} — ₹${plan.price}/${plan.period}`;
    const userEmail = user?.email ?? "(not signed in)";
    const message = encodeURIComponent(
      `Hi! I'd like to upgrade to GlowAI Pro.\n\nPlan: ${planLabel}\nEmail: ${userEmail}\n\nPlease activate my account. Thanks!`
    );
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${message}`, "_blank", "noopener,noreferrer");
  };

  const handleUpgrade = async (plan: Plan) => {
    if (!user) {
      toast.message("Sign in to upgrade", {
        description: "Create a free account first, then come back to Glow Pro.",
      });
      window.location.href = "/auth?next=/pro";
      return;
    }

    setCheckoutPlanId(plan.id);
    try {
      const res = await fetch("/api/subscriptions/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: plan.id }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        if (data.fallback === "whatsapp" || res.status === 503) {
          toast.message("Online checkout unavailable", {
            description: "Opening WhatsApp so we can activate Pro for you.",
          });
          handleWhatsApp(plan);
          return;
        }
        throw new Error(data.error || "Checkout failed");
      }

      const ready = await loadRazorpayScript();
      if (!ready || !window.Razorpay) {
        toast.error("Could not load payment widget — trying WhatsApp instead.");
        handleWhatsApp(plan);
        return;
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency || "INR",
        name: "GlowAI",
        description: data.planName || `Glow Pro ${plan.name}`,
        order_id: data.orderId,
        prefill: data.prefill || {},
        theme: { color: "#C9847A" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch("/api/subscriptions/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...response, planId: plan.id }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(verifyData.error || "Payment verification failed");
            }
            await refreshProfile();
            toast.success("Welcome to Glow Pro!");
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Payment could not be verified");
          }
        },
        modal: {
          ondismiss: () => setCheckoutPlanId(null),
        },
      });
      rzp.open();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Checkout failed");
      handleWhatsApp(plan);
    } finally {
      setCheckoutPlanId(null);
    }
  };

  const handleContactMonthly = () => {
    void handleUpgrade(PLANS[0]);
  };

  // ── Auth loading skeleton ────────────────────────────────────────
  if (authLoading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4" />
          <p className="text-muted">Loading…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      {isPro && (
        <div className="bg-sage text-inverse text-center py-3 text-sm font-medium">
          You are already a Glow Pro member! Enjoy your exclusive features.
        </div>
      )}
      {/* ── Hero ──────────────────────────────────────────────── */}
      <div className="bg-gradient-to-br from-rose to-rose-dark text-inverse">
        <div className="max-w-5xl mx-auto px-6 py-20 text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            <Crown className="w-7 h-7" aria-hidden />
            <p className="text-[11px] uppercase tracking-[0.2em] opacity-80">Glow Pro</p>
          </div>
          <h1 className="font-display text-5xl sm:text-6xl mb-6 leading-tight">
            Your skin deserves the full picture.
          </h1>
          <p className="text-lg opacity-90 max-w-2xl mx-auto leading-relaxed">
            Unlock photo progress tracking, unlimited AI routines, and dermatologist
            Q&amp;A — all built for Indian skin.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-x-8 gap-y-3 text-sm opacity-80">
            {[
              { icon: <Star className="w-4 h-4 fill-current" />, label: "4.9 / 5 rating" },
              { icon: <CheckCircle className="w-4 h-4 fill-current" />, label: "10 000+ users" },
              { icon: <Crown className="w-4 h-4 fill-current" />, label: "Cancel anytime" },
            ].map(({ icon, label }) => (
              <span key={label} className="flex items-center gap-2">
                {icon} {label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ── Pricing ───────────────────────────────────────────── */}
      <div className="max-w-5xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <p className="text-[11px] uppercase tracking-[0.2em] text-rose mb-3">Pricing</p>
          <h2 className="font-display text-3xl text-charcoal">Choose your plan</h2>
          <p className="text-muted mt-3 text-sm">Cancel anytime. No lock-in.</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`relative bg-white rounded-card p-8 border-2 transition-shadow ${
                plan.popular
                  ? "border-rose shadow-xl"
                  : "border-rose-light hover:border-rose hover:shadow-md"
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                  <span className="bg-rose text-inverse text-xs font-medium px-4 py-1 rounded-full shadow">
                    Most popular
                  </span>
                </div>
              )}

              <div className="text-center mb-8">
                <h3 className="font-display text-2xl text-charcoal mb-3">{plan.name}</h3>
                <div className="flex items-baseline justify-center gap-1">
                  <span className="text-4xl font-bold text-charcoal">₹{plan.price}</span>
                  <span className="text-muted text-sm">/{plan.period}</span>
                </div>
                {plan.perMonth && (
                  <p className="text-xs text-muted mt-1">{plan.perMonth} billed annually</p>
                )}
                {plan.savings && (
                  <span className="inline-block mt-2 bg-sage-light text-sage text-xs font-medium px-3 py-0.5 rounded-full">
                    {plan.savings}
                  </span>
                )}
              </div>

              <ul className="space-y-3 mb-8">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-sm">
                    <CheckCircle className="w-4 h-4 text-sage flex-shrink-0 mt-0.5" aria-hidden />
                    <span className="text-charcoal">{f}</span>
                  </li>
                ))}
              </ul>

              <Button
                onClick={() => void handleUpgrade(plan)}
                disabled={!!checkoutPlanId || isPro}
                className={`w-full flex items-center justify-center gap-2 ${
                  plan.popular
                    ? "bg-rose hover:bg-rose-dark text-inverse"
                    : "bg-sage hover:bg-sage/80 text-inverse"
                }`}
              >
                {checkoutPlanId === plan.id
                  ? "Opening checkout…"
                  : isPro
                    ? "Already Pro"
                    : "Upgrade with Razorpay"}
              </Button>
              <button
                type="button"
                onClick={() => handleWhatsApp(plan)}
                className="mt-3 flex w-full items-center justify-center gap-2 text-xs text-muted hover:text-rose"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                Or upgrade via WhatsApp
              </button>
              <p className="text-center text-xs text-muted mt-3">Activated within 2 hours · UPI / bank transfer accepted</p>
            </div>
          ))}
        </div>

        {/* Info note */}
        <div className="mt-8 max-w-md mx-auto flex items-start gap-3 rounded-card bg-sage-light border border-sage/30 p-4">
          <CheckCircle className="w-4 h-4 text-sage flex-shrink-0 mt-0.5" aria-hidden />
          <p className="text-sm text-sage">
            Tap <strong>Upgrade via WhatsApp</strong> — we&apos;ll send a UPI / bank transfer link and activate your Pro account within 2 hours.
          </p>
        </div>
      </div>

      {/* ── Comparison table ──────────────────────────────────── */}
      <div className="bg-white border-t border-rose-light">
        <div className="max-w-5xl mx-auto px-6 py-20">
          <div className="text-center mb-12">
            <p className="text-[11px] uppercase tracking-[0.2em] text-rose mb-3">Compare</p>
            <h2 className="font-display text-3xl text-charcoal">Free vs Pro</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full max-w-3xl mx-auto text-sm">
              <thead>
                <tr className="border-b border-rose-light">
                  <th className="text-left py-4 px-4 text-charcoal font-medium">Feature</th>
                  <th className="text-center py-4 px-4 text-muted font-normal">Free</th>
                  <th className="text-center py-4 px-4 text-rose font-medium">Pro</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map(({ feature, free, pro }) => (
                  <tr key={feature} className="border-b border-rose-light last:border-0">
                    <td className="py-4 px-4 text-charcoal">{feature}</td>
                    <td className="py-4 px-4 text-center">
                      <Cell value={free} />
                    </td>
                    <td className="py-4 px-4 text-center">
                      <Cell value={pro} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── Testimonials ──────────────────────────────────────── */}
      <div className="max-w-5xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <p className="text-[11px] uppercase tracking-[0.2em] text-rose mb-3">Reviews</p>
          <h2 className="font-display text-3xl text-charcoal">What Pro users say</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t) => (
            <div key={t.name} className="bg-white rounded-card border border-rose-light p-6 flex flex-col gap-4">
              <div className="flex gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="w-4 h-4 text-gold fill-current" aria-hidden />
                ))}
              </div>
              <p className="text-muted text-sm leading-relaxed flex-1">&ldquo;{t.quote}&rdquo;</p>
              <div className="flex items-center gap-3 pt-2 border-t border-rose-light">
                <div className="w-9 h-9 bg-rose rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-inverse text-sm font-medium">{t.initial}</span>
                </div>
                <div>
                  <p className="font-medium text-charcoal text-sm">{t.name}</p>
                  <p className="text-xs text-muted">{t.city}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Bottom CTA ────────────────────────────────────────── */}
      <div className="border-t border-rose-light bg-white py-16 px-6 text-center">
        <p className="text-[11px] uppercase tracking-[0.2em] text-rose mb-4">Ready?</p>
        <h2 className="font-display text-3xl text-charcoal mb-4">Start your glow journey today.</h2>
        <p className="text-muted text-sm mb-8">
          ₹199/month · Cancel anytime · Indian products only
        </p>
        <Button
          onClick={handleContactMonthly}
          className="bg-rose hover:bg-rose-dark text-inverse px-10 py-3 rounded-full text-sm inline-flex items-center gap-2"
        >
          <MessageCircle className="w-4 h-4" aria-hidden />
          Upgrade via WhatsApp
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
