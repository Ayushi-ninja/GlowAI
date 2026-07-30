"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase/client";

function AuthPageInner() {
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"method" | "email-sent">("method");
  const [method, setMethod] = useState<"google" | "email">("google");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const fromQuery = searchParams.get("error");
    if (fromQuery) setError(fromQuery);
  }, [searchParams]);

  useEffect(() => {
    if (!loading && user) {
      const next = searchParams.get("next") || "/dashboard";
      router.replace(next.startsWith("/") ? next : "/dashboard");
    }
  }, [user, loading, router, searchParams]);

  const handleGoogle = async () => {
    setError(null);
    setBusy(true);
    try {
      const next = searchParams.get("next") || "/dashboard";
      await signInWithGoogle(next);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Google sign-in failed. Enable Google provider in Supabase and add http://localhost:3000/auth/callback to Redirect URLs."
      );
      setBusy(false);
    }
  };

  const handleSendEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: true,
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (otpError) throw otpError;
      setSuccess(`Magic link / code sent to ${email.trim()}`);
      setStep("email-sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send email login");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: otp.trim(),
        type: "email",
      });
      if (verifyError) throw verifyError;
      router.replace(searchParams.get("next") || "/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid code");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <p className="text-muted text-sm">Loading…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-card border border-rose-light p-8 shadow-sm">
        <p className="text-[11px] uppercase tracking-[0.2em] text-rose">Welcome</p>
        <h1 className="font-display text-3xl text-charcoal mt-1 mb-2">Sign in to GlowAI</h1>
        <p className="text-muted text-sm mb-6">
          Save routines, track progress, and unlock Glow Pro.
        </p>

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

        {step === "method" && (
          <>
            <div className="flex gap-2 mb-6 p-1 bg-rose-light/40 rounded-full">
              {(["google", "email"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMethod(m);
                    setError(null);
                  }}
                  className={`flex-1 py-2 px-4 rounded-full text-sm capitalize transition-colors ${
                    method === m ? "bg-rose text-inverse" : "text-muted hover:text-charcoal"
                  }`}
                >
                  {m === "google" ? "Google" : "Email"}
                </button>
              ))}
            </div>

            {method === "google" && (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-3 rounded-full bg-charcoal text-inverse py-3 px-6 text-sm transition hover:bg-charcoal/80 disabled:opacity-50"
                >
                  <GoogleIcon />
                  {busy ? "Redirecting to Google…" : "Continue with Google"}
                </button>
                <p className="text-xs text-muted text-center leading-relaxed">
                  Requires Google provider enabled in Supabase, plus{" "}
                  <code className="text-[10px]">http://localhost:3000/auth/callback</code> in
                  Authentication → URL Configuration → Redirect URLs.
                </p>
              </div>
            )}

            {method === "email" && (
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
                    required
                    className="w-full px-4 py-3 rounded-full border border-rose-light bg-cream text-sm text-charcoal outline-none focus:ring-2 focus:ring-rose/40"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-full bg-rose text-inverse py-3 px-6 text-sm transition hover:bg-rose-dark disabled:opacity-50"
                >
                  {busy ? "Sending…" : "Send magic link / code"}
                </button>
              </form>
            )}
          </>
        )}

        {step === "email-sent" && (
          <form onSubmit={handleVerifyEmailOtp} className="space-y-4">
            <p className="text-sm text-muted">
              Check your inbox for a magic link, or enter the 6–8 digit code below.
            </p>
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))}
              placeholder="Enter code"
              inputMode="numeric"
              className="w-full px-4 py-3 rounded-full border border-rose-light bg-cream text-center text-lg tracking-widest text-charcoal outline-none focus:ring-2 focus:ring-rose/40"
            />
            <button
              type="submit"
              disabled={busy || otp.length < 6}
              className="w-full rounded-full bg-rose text-inverse py-3 px-6 text-sm transition hover:bg-rose-dark disabled:opacity-50"
            >
              {busy ? "Verifying…" : "Verify & sign in"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("method");
                setOtp("");
              }}
              className="w-full text-center text-xs text-muted hover:text-charcoal"
            >
              ← Use a different method
            </button>
          </form>
        )}

        <p className="text-xs text-muted text-center mt-6">
          <Link href="/" className="underline hover:text-charcoal">
            Back to home
          </Link>
        </p>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z" />
      <path fill="#FBBC05" d="M3.964 10.707c-.18-.54-.282-1.117-.282-1.707s.102-1.167.282-1.707V4.961H.957C.347 6.175 0 7.548 0 9s.348 2.825.957 4.039l3.007-2.332z" />
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z" />
    </svg>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-cream flex items-center justify-center">
          <p className="text-muted text-sm">Loading…</p>
        </div>
      }
    >
      <AuthPageInner />
    </Suspense>
  );
}
