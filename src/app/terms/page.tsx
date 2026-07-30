import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "GlowAI's terms of service and usage conditions.",
};

const TERMS = [
  {
    title: "Acceptance",
    body: 'By using GlowAI ("the Service"), you agree to these terms. If you disagree, please do not use the Service.',
  },
  {
    title: "Not medical advice",
    body: "GlowAI provides general skincare information and AI-generated product recommendations. This is NOT a substitute for professional dermatological or medical advice. Always consult a qualified dermatologist for medical skin conditions such as severe acne, eczema, psoriasis, or melasma.",
  },
  {
    title: "Your account",
    body: "You are responsible for maintaining the confidentiality of your account. You must be at least 13 years old to use the Service. Users under 18 require parental consent.",
  },
  {
    title: "Affiliate links",
    body: "Product recommendations may include affiliate links to Nykaa, Amazon India, and Myntra. We earn a small commission on purchases made through these links at no extra cost to you. This never influences our AI recommendations.",
  },
  {
    title: "Pro subscription",
    body: "Glow Pro is billed monthly (₹199) or annually (₹1499) via Razorpay. Subscriptions auto-renew. You may cancel at any time; access continues until the end of the billing period.",
  },
  {
    title: "Limitation of liability",
    body: "GlowAI is provided 'as is'. We are not liable for any adverse reactions to products or routines recommended by the Service. Always patch-test new products before full use.",
  },
  {
    title: "Changes to terms",
    body: "We may update these terms. Continued use of the Service after changes constitutes acceptance. We will notify registered users of material changes by email.",
  },
  {
    title: "Governing law",
    body: "These terms are governed by the laws of India. Disputes shall be resolved in the courts of Mumbai, Maharashtra.",
  },
];

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <p className="text-[11px] uppercase tracking-[0.2em] text-rose mb-4">Legal</p>
      <h1 className="font-display text-4xl text-charcoal mb-2 leading-tight">
        Terms of Service
      </h1>
      <p className="text-muted text-sm mb-10">Last updated: May 2025</p>
      <div className="space-y-8">
        {TERMS.map((t) => (
          <div key={t.title}>
            <h2 className="font-medium text-charcoal mb-2">{t.title}</h2>
            <p className="text-sm text-muted leading-relaxed">{t.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
