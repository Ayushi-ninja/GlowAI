"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QuizFlow } from "@/components/quiz/quiz-flow";
import { GeneratingStatus } from "@/components/quiz/generating-status";
import { QuizAnswers } from "@/lib/quiz/quiz-data";
import { useSera } from "@/hooks/useSera";
import { toast } from "sonner";

export default function QuizPage() {
  const router = useRouter();
  const { getRoutine } = useSera();
  const [isGenerating, setIsGenerating] = useState(false);

  const handleQuizComplete = async (answers: QuizAnswers) => {
    setIsGenerating(true);
    // Warm Ollama in parallel — first response is faster when the model is loaded
    void fetch("/api/sera/warm", { method: "POST" }).catch(() => {});
    try {
      // Persist quiz answers for later "Save my routine" / claim flow
      sessionStorage.setItem("quizAnswers", JSON.stringify(answers));

      const routine = await getRoutine(answers);
      if (routine) {
        sessionStorage.setItem("glowai_routine", JSON.stringify(routine));
        sessionStorage.setItem("glowai_pending_routine", JSON.stringify(routine));
        // Build skin-twin embedding for matching (non-blocking)
        void fetch("/api/twins/generate-embedding", { method: "POST" }).catch(() => {});
        router.push("/routine");
      } else {
        toast.error("Failed to generate routine. Please try again.");
      }
    } catch (error) {
      console.error("Error processing quiz:", error);
      toast.error("An unexpected error occurred.");
    } finally {
      setIsGenerating(false);
    }
  };

  if (isGenerating) {
    return <GeneratingStatus />;
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="pt-8">
        <div className="mb-8 px-6 text-center">
          <p className="text-[11px] uppercase tracking-[0.2em] text-rose">AI Skin Quiz</p>
          <h1 className="mt-2 font-display text-4xl text-charcoal">
            Discover Your Perfect Skincare Routine
          </h1>
          <p className="text-muted mt-4 max-w-2xl mx-auto text-sm leading-relaxed">
            Answer 12 simple questions about your skin, concerns, and lifestyle.
            Our AI will create a personalised routine just for you.
          </p>
        </div>
        <QuizFlow onComplete={handleQuizComplete} />
      </div>
    </div>
  );
}
