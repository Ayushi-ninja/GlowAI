"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { QuizAnswers } from "@/lib/quiz/quiz-data";

export interface Message {
  role: "user" | "sera";
  content: string;
}

export interface Product {
  name: string;
  brand: string;
}

export interface ProgressData {
  weekNumber: number;
  userNotes?: string;
  photoUrls?: string[];
}

export type RoutineResult = Record<string, unknown>;
export type ScanResult = Record<string, unknown>;
export type ProgressReport = Record<string, unknown>;

function mapQuizToApi(answers: QuizAnswers) {
  return {
    skinType: answers.skin_type,
    concerns: answers.concerns,
    skinTone: answers.skin_tone,
    age: answers.age,
    climate: answers.climate,
    budget: answers.budget,
    currentProducts: answers.current_products || [],
    allergies: answers.allergies || [],
    routineTime: answers.routine_complexity,
    newToSkincare: answers.is_new_to_skincare,
  };
}

export function useSera() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getRoutine = async (quizAnswers: QuizAnswers): Promise<RoutineResult | null> => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/routine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mapQuizToApi(quizAnswers)),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error ?? "Failed to generate routine");
        toast.error(data.error ?? "Failed to generate routine");
        return null;
      }
      return data.routine as RoutineResult;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
      toast.error(err instanceof Error ? err.message : "Network error");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const scanProducts = async (
    products: Product[],
    skinType?: string
  ): Promise<ScanResult | null> => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/scanner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ products, skinType }),
      });
      const data = await res.json();
      if (res.status === 429) {
        setError(data.error ?? "Daily scan limit reached");
        toast.error(data.error ?? "Daily scan limit reached. Upgrade to Glow Pro.");
        return null;
      }
      if (!res.ok || !data.success) {
        setError(data.error ?? "Failed to scan products");
        toast.error(data.error ?? "Failed to scan products");
        return null;
      }
      return data.scan as ScanResult;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
      toast.error(err instanceof Error ? err.message : "Network error");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const chat = async (
    message: string,
    history?: Message[],
    onChunk?: (partialReply: string) => void
  ): Promise<string | null> => {
    setLoading(true);
    setError(null);
    try {
      const hour = new Date().getHours();
      const afterDark = hour >= 22 || hour < 5;
      const res = await fetch("/api/sera/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          conversationHistory: history ?? [],
          stream: true,
          afterDark,
        }),
      });

      const contentType = res.headers.get("content-type") || "";

      // SSE stream path
      if (contentType.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let full = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() || "";

          for (const part of parts) {
            const line = part.split("\n").find((l) => l.startsWith("data: "));
            if (!line) continue;
            let payload: { type: string; reply?: string; error?: string };
            try {
              payload = JSON.parse(line.slice(6));
            } catch {
              continue;
            }
            if (payload.type === "error") {
              throw new Error(payload.error || "Sera is unavailable");
            }
            if (
              (payload.type === "delta" || payload.type === "done") &&
              payload.reply != null
            ) {
              full = payload.reply;
              onChunk?.(full);
            }
          }
        }

        if (!full.trim()) {
          setError("Sera is unavailable");
          toast.error("Sera is unavailable");
          return null;
        }
        return full;
      }

      // JSON fallback
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error ?? "Sera is unavailable");
        toast.error(data.error ?? "Sera is unavailable");
        return null;
      }
      const reply = data.reply as string;
      onChunk?.(reply);
      return reply;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
      toast.error(err instanceof Error ? err.message : "Network error");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const getProgress = async (data: ProgressData): Promise<ProgressReport | null> => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error ?? "Failed to generate progress report");
        toast.error(json.error ?? "Failed to generate progress report");
        return null;
      }
      return json.report as ProgressReport;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
      toast.error(err instanceof Error ? err.message : "Network error");
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { loading, error, getRoutine, scanProducts, chat, getProgress };
}
