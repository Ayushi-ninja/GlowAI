import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How GlowAI collects, uses, and protects your personal data.",
};

const SECTIONS = [
  {
    title: "What we collect",
    body: "We collect the quiz answers you provide (skin type, concerns, budget, etc.), your email address when you create an account, and anonymised usage analytics (pages visited, feature engagement). We do not collect payment card data — all payments are processed by Razorpay.",
  },
  {
    title: "How we use your data",
    body: "Your quiz data is used solely to generate and store your skincare routine. Your email is used to authenticate you and send you product or routine updates if you opt in. Analytics data helps us improve the product. We do not sell your data to third parties, ever.",
  },
  {
    title: "Skin photos (Glow Pro)",
    body: "If you use the Photo Progress Tracker (Glow Pro feature), your photos are encrypted at rest and are private by default. They are never shared with third parties and are never used to train AI models. You can delete them at any time from your dashboard.",
  },
  {
    title: "AI model training",
    body: "GlowAI's AI assistant (Sera) runs entirely on our own infrastructure using a locally-hosted open-source model. Your conversations and quiz answers are never sent to a third-party AI provider and are never used to train any external AI model.",
  },
  {
    title: "Data retention",
    body: "Routine data is retained as long as your account is active. If you delete your account, all personal data is permanently removed within 30 days. You may request deletion at any time by emailing privacy@glowai.com.",
  },
  {
    title: "Contact",
    body: "For privacy concerns, contact us at privacy@glowai.com. For Indian users, this policy is governed by the IT Act, 2000 and the DPDP Act, 2023.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <p className="text-[11px] uppercase tracking-[0.2em] text-rose mb-4">Legal</p>
      <h1 className="font-display text-4xl text-charcoal mb-2 leading-tight">
        Privacy Policy
      </h1>
      <p className="text-muted text-sm mb-10">Last updated: May 2025</p>
      <div className="space-y-8">
        {SECTIONS.map((s) => (
          <div key={s.title}>
            <h2 className="font-medium text-charcoal mb-2">{s.title}</h2>
            <p className="text-sm text-muted leading-relaxed">{s.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
