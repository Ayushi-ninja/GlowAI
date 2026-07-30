"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "./auth-provider";
import { supabase } from "@/lib/supabase/client";

interface SignInModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Where to send the user after Google OAuth (default: current path). */
  returnTo?: string;
  /** Called after email/phone OTP verifies successfully. */
  onSuccess?: () => void;
}

type Step = "method" | "verify-email" | "verify-phone";

export function SignInModal({ isOpen, onClose, returnTo, onSuccess }: SignInModalProps) {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [method, setMethod] = useState<"google" | "email" | "phone">("google");
  const [step, setStep] = useState<Step>("method");
  const { signInWithGoogle } = useAuth();

  const resetState = () => {
    setEmail("");
    setPhone("");
    setOtp("");
    setError(null);
    setSuccess(null);
    setStep("method");
    setLoading(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleGoogleSignIn = async () => {
    try {
      setError(null);
      setLoading(true);
      const next =
        returnTo ||
        (typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search}`
          : "/");
      await signInWithGoogle(next);
      // Full-page redirect to Google — modal unmounts with navigation
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Google sign-in failed. Check Supabase Google provider settings."
      );
      setLoading(false);
    }
  };

  const handleSendEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: true,
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (otpError) throw otpError;
      setSuccess(`Login code sent to ${email.trim()}`);
      setStep("verify-email");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send email login");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.trim().length < 6) {
      setError("Enter the code from your email.");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: otp.trim(),
        type: "email",
      });
      if (verifyError) throw verifyError;
      onSuccess?.();
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;

    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const normalised = phone.trim().startsWith("+")
        ? phone.trim()
        : `+91${phone.trim().replace(/\D/g, "")}`;
      const { error: otpError } = await supabase.auth.signInWithOtp({
        phone: normalised,
        options: { shouldCreateUser: true },
      });
      if (otpError) throw otpError;
      setSuccess("OTP sent to " + normalised);
      setPhone(normalised);
      setStep("verify-phone");
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} (Phone OTP needs an SMS provider configured in Supabase.)`
          : "Failed to send OTP"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.trim().length < 4) {
      setError("Enter the OTP you received.");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        phone,
        token: otp.trim(),
        type: "sms",
      });
      if (verifyError) throw verifyError;
      onSuccess?.();
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/60 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && handleClose()}
      role="presentation"
    >
      <div
        className="relative w-full max-w-md mx-4 bg-cream rounded-card border border-rose-light p-8 shadow-lg"
        role="dialog"
        aria-modal="true"
        aria-label="Sign in to GlowAI"
        onKeyDown={(e) => e.key === "Escape" && handleClose()}
        tabIndex={-1}
      >
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-rose">Welcome</p>
            <h2 className="font-display text-2xl text-charcoal mt-1">
              {step.startsWith("verify") ? "Enter your code" : "Sign in to GlowAI"}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="w-8 h-8 flex items-center justify-center rounded-full text-muted hover:text-charcoal hover:bg-rose-light transition-colors"
          >
            ✕
          </button>
        </div>

        {step === "method" && (
          <div className="flex gap-1 mb-6 p-1 bg-rose-light/40 rounded-full">
            {(["google", "email", "phone"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMethod(m);
                  setError(null);
                }}
                className={`flex-1 py-2 px-2 rounded-full text-xs sm:text-sm transition-colors capitalize ${
                  method === m ? "bg-rose text-inverse" : "text-muted hover:text-charcoal"
                }`}
              >
                {m === "google" ? "Google" : m === "email" ? "Email" : "Phone"}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-card bg-rose-light border border-rose/30 px-4 py-3 text-sm text-rose-dark whitespace-pre-wrap">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 rounded-card bg-sage-light border border-sage/30 px-4 py-3 text-sm text-sage">
            {success}
          </div>
        )}

        {step === "method" && method === "google" && (
          <div className="text-center space-y-4">
            <p className="text-sm font-light text-muted">
              Sign in to save your skincare routine and track progress.
            </p>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-3 rounded-full bg-charcoal text-inverse py-3 px-6 text-sm transition hover:bg-charcoal/80 disabled:opacity-50"
            >
              {loading ? "Opening Google…" : "Continue with Google"}
            </button>
            <p className="text-xs text-muted">
              If Google shows a blank page, use Email instead — or configure Google in Supabase.
            </p>
            <Link
              href={`/auth?next=${encodeURIComponent(returnTo || "/quiz/result")}`}
              className="text-xs text-rose underline"
              onClick={handleClose}
            >
              Open full sign-in page
            </Link>
          </div>
        )}

        {step === "method" && method === "email" && (
          <form onSubmit={handleSendEmailOtp} className="space-y-4">
            <div>
              <label className="block text-xs uppercase tracking-wide text-muted mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2 rounded-full border border-rose-light bg-white text-sm text-charcoal outline-none focus:ring-2 focus:ring-rose/40"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-rose text-inverse py-3 px-6 text-sm transition hover:bg-rose-dark disabled:opacity-50"
            >
              {loading ? "Sending…" : "Send login code"}
            </button>
          </form>
        )}

        {step === "method" && method === "phone" && (
          <form onSubmit={handleSendPhoneOtp} className="space-y-4">
            <div>
              <label className="block text-xs uppercase tracking-wide text-muted mb-2">
                Mobile number
              </label>
              <div className="flex gap-2">
                <span className="inline-flex items-center px-3 rounded-full border border-rose-light bg-white text-sm text-muted select-none">
                  +91
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98765 43210"
                  inputMode="numeric"
                  maxLength={15}
                  className="flex-1 px-4 py-2 rounded-full border border-rose-light bg-white text-sm text-charcoal outline-none focus:ring-2 focus:ring-rose/40"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-rose text-inverse py-3 px-6 text-sm transition hover:bg-rose-dark disabled:opacity-50"
            >
              {loading ? "Sending…" : "Send OTP"}
            </button>
          </form>
        )}

        {step === "verify-email" && (
          <form onSubmit={handleVerifyEmailOtp} className="space-y-4">
            <p className="text-sm font-light text-muted">
              Enter the code emailed to <span className="text-charcoal font-normal">{email}</span>,
              or open the magic link in that email.
            </p>
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))}
              placeholder="••••••"
              inputMode="numeric"
              maxLength={8}
              className="w-full px-6 py-4 rounded-card border border-rose-light bg-white text-center text-2xl tracking-[0.5em] text-charcoal outline-none focus:ring-2 focus:ring-rose/40"
              required
              autoFocus
            />
            <button
              type="submit"
              disabled={loading || otp.length < 6}
              className="w-full rounded-full bg-rose text-inverse py-3 px-6 text-sm transition hover:bg-rose-dark disabled:opacity-50"
            >
              {loading ? "Verifying…" : "Verify & Sign In"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("method");
                setOtp("");
                setError(null);
              }}
              className="w-full text-center text-xs text-muted hover:text-charcoal transition"
            >
              ← Back
            </button>
          </form>
        )}

        {step === "verify-phone" && (
          <form onSubmit={handleVerifyPhoneOtp} className="space-y-4">
            <p className="text-sm font-light text-muted">
              Enter the 6-digit code sent to{" "}
              <span className="text-charcoal font-normal">{phone}</span>.
            </p>
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="••••••"
              inputMode="numeric"
              maxLength={6}
              className="w-full px-6 py-4 rounded-card border border-rose-light bg-white text-center text-2xl tracking-[0.5em] text-charcoal outline-none focus:ring-2 focus:ring-rose/40"
              required
              autoFocus
            />
            <button
              type="submit"
              disabled={loading || otp.length < 6}
              className="w-full rounded-full bg-rose text-inverse py-3 px-6 text-sm transition hover:bg-rose-dark disabled:opacity-50"
            >
              {loading ? "Verifying…" : "Verify & Sign In"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("method");
                setOtp("");
                setError(null);
              }}
              className="w-full text-center text-xs text-muted hover:text-charcoal transition"
            >
              ← Change number
            </button>
          </form>
        )}

        <p className="text-xs text-muted text-center mt-6">
          By signing up you agree to our{" "}
          <Link href="/terms" onClick={handleClose} className="underline hover:text-charcoal transition-colors">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" onClick={handleClose} className="underline hover:text-charcoal transition-colors">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
