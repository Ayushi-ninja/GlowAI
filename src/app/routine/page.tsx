"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useRoutine } from "@/hooks/useRoutine";
import { RoutineDisplay } from "@/components/routine/routine-display";
import { useAuth } from "@/hooks/useAuth";
import { normalizeRoutineForDisplay } from "@/lib/routine-adapter";
import { SignInModal } from "@/components/auth/sign-in-modal";
import type { Routine } from "@/lib/ai/recommendation-engine";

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
    routine_time: String(answers.routineTime || answers.routine_complexity || answers.routine_time || ""),
    new_to_skincare: Boolean(
      answers.newToSkincare ?? answers.is_new_to_skincare ?? answers.new_to_skincare ?? false
    ),
  };
}

export default function RoutinePage() {
  const { routine, isLoaded } = useRoutine();
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [showSignIn, setShowSignIn] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (isLoaded && !routine) {
      router.push("/quiz");
    }
  }, [isLoaded, routine, router]);

  const displayRoutine: Routine | null = useMemo(
    () => (routine ? normalizeRoutineForDisplay(routine) : null),
    [routine]
  );

  const claimRoutine = useCallback(async (routineToSave: Routine) => {
    setSaveState("saving");
    setSaveError(null);

    try {
      let skinProfile = {};
      try {
        const raw = sessionStorage.getItem(QUIZ_ANSWERS_KEY);
        if (raw) skinProfile = buildSkinProfileFromQuiz(JSON.parse(raw));
      } catch {
        // ignore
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
      setSaveState("saved");
      // Show it on the dashboard immediately
      router.push("/dashboard");
    } catch (err) {
      setSaveState("error");
      setSaveError(err instanceof Error ? err.message : "Failed to save routine");
    }
  }, [router]);

  // After sign-in, finish a pending save
  useEffect(() => {
    if (authLoading || !user || !displayRoutine) return;
    if (saveState === "saved" || saveState === "saving") return;

    if (sessionStorage.getItem(PENDING_SAVE_FLAG) === "1") {
      void claimRoutine(displayRoutine);
    }
  }, [authLoading, user, displayRoutine, saveState, claimRoutine]);

  const handleSave = () => {
    if (!displayRoutine || saveState === "saving" || saveState === "saved") return;

    sessionStorage.setItem("glowai_routine", JSON.stringify(displayRoutine));
    sessionStorage.setItem("glowai_pending_routine", JSON.stringify(displayRoutine));
    sessionStorage.setItem(PENDING_SAVE_FLAG, "1");

    if (!user) {
      setShowSignIn(true);
      return;
    }

    void claimRoutine(displayRoutine);
  };

  if (!isLoaded || !displayRoutine) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4" />
          <p className="text-muted">Loading your routine…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="py-8">
        <div className="mb-8 text-center">
          <p className="text-[11px] uppercase tracking-[0.2em] text-rose">
            Your Custom Routine
          </p>
          <h1 className="font-display text-4xl text-charcoal mt-2">
            AI Personalized Regimen
          </h1>
        </div>
        <RoutineDisplay
          routine={displayRoutine}
          isAuthenticated={!!user}
          onSave={handleSave}
          saveState={saveState}
          saveError={saveError}
        />
      </div>

      <SignInModal
        isOpen={showSignIn}
        onClose={() => setShowSignIn(false)}
        returnTo="/routine"
        onSuccess={() => setShowSignIn(false)}
      />
    </div>
  );
}
