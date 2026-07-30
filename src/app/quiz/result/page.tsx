"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RoutineDisplay } from "@/components/routine/routine-display";
import { Routine } from "@/lib/ai/recommendation-engine";
import { normalizeRoutineForDisplay } from "@/lib/routine-adapter";
import { SignInModal } from "@/components/auth/sign-in-modal";
import { useAuth } from "@/components/auth/auth-provider";
import {
  clearQuizBundle,
  loadQuizBundle,
  saveQuizBundle,
} from "@/lib/quiz-storage";

const PENDING_ROUTINE_KEY = "glowai_pending_routine";
const PENDING_SAVE_FLAG = "glowai_pending_save";
const QUIZ_ANSWERS_KEY = "quizAnswers";

function buildSkinProfileFromQuiz(answers: Record<string, unknown>) {
  return {
    skin_type: String(answers.skinType || answers.skin_type || ""),
    concerns: Array.isArray(answers.concerns) ? answers.concerns.map(String) : [],
    skin_tone: String(answers.skinTone || answers.skin_tone || ""),
    age: Number(answers.age) || undefined,
    climate: String(answers.climate || ""),
    budget: String(answers.budget || ""),
    allergies: Array.isArray(answers.allergies) ? answers.allergies.map(String) : [],
    current_products: Array.isArray(answers.currentProducts)
      ? answers.currentProducts.map(String)
      : Array.isArray(answers.current_products)
      ? answers.current_products.map(String)
      : [],
    routine_time: String(answers.routineTime || answers.routine_time || ""),
    new_to_skincare: Boolean(
      answers.newToSkincare ?? answers.new_to_skincare ?? false
    ),
  };
}

export default function QuizResultPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [routine, setRoutine] = useState<Routine | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSignIn, setShowSignIn] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);

  const claimRoutine = useCallback(async (routineToSave: Routine) => {
    setSaveState("saving");
    setSaveError(null);

    try {
      let skinProfile = {};
      try {
        const raw = sessionStorage.getItem(QUIZ_ANSWERS_KEY);
        if (raw) skinProfile = buildSkinProfileFromQuiz(JSON.parse(raw));
      } catch {
        // ignore bad quiz payload
      }

      const response = await fetch("/api/routine/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skinProfile,
          routine: routineToSave,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to save routine");
      }

      sessionStorage.removeItem(PENDING_SAVE_FLAG);
      sessionStorage.setItem("glowai_routine", JSON.stringify(routineToSave));
      clearQuizBundle();
      setSaveState("saved");
    } catch (err) {
      setSaveState("error");
      setSaveError(err instanceof Error ? err.message : "Failed to save routine");
    }
  }, []);

  useEffect(() => {
    // Prefer an already-generated routine (e.g. return from Google OAuth)
    const pending = sessionStorage.getItem(PENDING_ROUTINE_KEY);
    if (pending) {
      try {
        setRoutine(normalizeRoutineForDisplay(JSON.parse(pending)));
        setLoading(false);
        return;
      } catch {
        sessionStorage.removeItem(PENDING_ROUTINE_KEY);
      }
    }

    const stored = loadQuizBundle();
    if (stored?.routine) {
      try {
        setRoutine(
          normalizeRoutineForDisplay(stored.routine as Record<string, unknown>)
        );
        sessionStorage.setItem(PENDING_ROUTINE_KEY, JSON.stringify(stored.routine));
        setLoading(false);
        return;
      } catch {
        clearQuizBundle();
      }
    }

    const quizAnswers = sessionStorage.getItem(QUIZ_ANSWERS_KEY);
    if (!quizAnswers) {
      router.push("/quiz");
      return;
    }

    const generateRoutine = async () => {
      try {
        const answers = JSON.parse(quizAnswers);

        const response = await fetch("/api/routine", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(answers),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Failed to generate routine");
        }

        const normalized = normalizeRoutineForDisplay(data.routine || {});
        setRoutine(normalized);
        sessionStorage.setItem(PENDING_ROUTINE_KEY, JSON.stringify(normalized));
        sessionStorage.setItem("glowai_routine", JSON.stringify(normalized));
        saveQuizBundle({
          skinProfile: buildSkinProfileFromQuiz(answers),
          routine: normalized,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      } finally {
        setLoading(false);
      }
    };

    generateRoutine();
  }, [router]);

  // After sign-in (OTP or OAuth return), claim any pending save
  useEffect(() => {
    if (authLoading || !user || !routine || saveState === "saved" || saveState === "saving") {
      return;
    }

    const shouldClaim = sessionStorage.getItem(PENDING_SAVE_FLAG) === "1";
    if (shouldClaim) {
      void claimRoutine(routine);
    }
  }, [authLoading, user, routine, saveState, claimRoutine]);

  const handleSave = () => {
    if (!routine || saveState === "saving" || saveState === "saved") return;

    sessionStorage.setItem(PENDING_ROUTINE_KEY, JSON.stringify(routine));
    sessionStorage.setItem(PENDING_SAVE_FLAG, "1");

    if (!user) {
      setShowSignIn(true);
      return;
    }

    void claimRoutine(routine);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16 text-center">
        <div className="animate-pulse">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4" />
          <h2 className="font-display text-2xl text-charcoal mb-2">
            Creating Your Personalized Routine…
          </h2>
          <p className="text-muted">
            Our AI is analyzing your skin profile and selecting the perfect products for you.
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16 text-center">
        <div className="bg-rose-light border border-rose/40 rounded-card p-8">
          <h2 className="font-display text-2xl text-charcoal mb-4">
            Something went wrong
          </h2>
          <p className="text-muted mb-6">{error}</p>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="bg-rose text-inverse px-6 py-3 rounded-full hover:bg-rose-dark transition-colors"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  if (!routine) {
    return null;
  }

  return (
    <div className="min-h-screen bg-cream py-8">
      <div className="mb-8 text-center">
        <p className="text-[11px] uppercase tracking-[0.2em] text-rose">Your personalized routine</p>
        <h1 className="font-display text-4xl text-charcoal mt-2">
          Your Perfect Skincare Routine
        </h1>
        <p className="text-muted mt-4 max-w-2xl mx-auto">
          Based on your skin profile, concerns, and preferences. All products are carefully selected for Indian skin.
        </p>
      </div>

      <RoutineDisplay
        routine={routine}
        isAuthenticated={!!user}
        onSave={handleSave}
        saveState={saveState}
        saveError={saveError}
      />

      <SignInModal
        isOpen={showSignIn}
        onClose={() => setShowSignIn(false)}
        returnTo="/quiz/result"
        onSuccess={() => {
          // Auth state updates via provider; claim effect will run
          setShowSignIn(false);
        }}
      />
    </div>
  );
}
