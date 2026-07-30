"use client";

import { useState } from "react";
import {
  QuizQuestion,
  QuizAnswers,
  QUIZ_QUESTIONS,
  validateQuizAnswers,
  parseCurrentProducts,
  parseAllergies,
} from "@/lib/quiz/quiz-data";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";

interface QuizFlowProps {
  onComplete: (answers: QuizAnswers) => void;
}

export function QuizFlow({ onComplete }: QuizFlowProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<QuizAnswers>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const currentQuestion = QUIZ_QUESTIONS[currentStep];
  const isLastStep = currentStep === QUIZ_QUESTIONS.length - 1;
  const progress = ((currentStep + 1) / QUIZ_QUESTIONS.length) * 100;

  const updateAnswer = (questionId: string, value: string | string[] | number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    if (errors[questionId]) {
      setErrors((prev) => ({ ...prev, [questionId]: "" }));
    }
  };

  const validateCurrentStep = (): boolean => {
    const question = currentQuestion;
    const answer = answers[question.id as keyof QuizAnswers];

    if (question.required && (!answer || (Array.isArray(answer) && answer.length === 0))) {
      setErrors((prev) => ({ ...prev, [question.id]: "This field is required" }));
      return false;
    }

    if (question.type === "number" && question.validation) {
      const num = Number(answer);
      if (
        isNaN(num) ||
        num < (question.validation.min || 0) ||
        num > (question.validation.max || Infinity)
      ) {
        setErrors((prev) => ({
          ...prev,
          [question.id]: `Please enter a number between ${question.validation?.min || 0} and ${
            question.validation?.max || 100
          }`,
        }));
        return false;
      }
    }

    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;

    if (isLastStep) {
      try {
        const parsedAnswers = {
          ...answers,
          current_products: parseCurrentProducts(String(answers.current_products || "")),
          allergies: parseAllergies(String(answers.allergies || "")),
        };

        const coerced = {
          ...parsedAnswers,
          is_new_to_skincare:
            parsedAnswers.is_new_to_skincare === ("true" as unknown) ||
            parsedAnswers.is_new_to_skincare === true,
        };
        const validatedAnswers = validateQuizAnswers(coerced);
        onComplete(validatedAnswers);
      } catch (error) {
        setErrors((prev) => ({
          ...prev,
          general: error instanceof Error ? error.message : "Validation failed",
        }));
      }
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const renderQuestionInput = (question: QuizQuestion) => {
    const answer = answers[question.id as keyof QuizAnswers];

    switch (question.type) {
      case "single":
        return (
          <div className="space-y-3">
            {question.options?.map((option) => (
              <label
                key={option.value}
                className="option-sparkle relative flex cursor-pointer items-start space-x-3 rounded-card border border-rose-light bg-surface/50 p-4"
              >
                <input
                  type="radio"
                  name={question.id}
                  value={option.value}
                  checked={answer === option.value}
                  onChange={(e) => updateAnswer(question.id, e.target.value as string)}
                  className="mt-1 accent-rose focus:ring-rose"
                />
                <div className="flex-1">
                  <div className="font-medium text-charcoal">{option.label}</div>
                  {option.description && (
                    <div className="mt-1 text-sm text-muted">{option.description}</div>
                  )}
                </div>
              </label>
            ))}
          </div>
        );

      case "multiple":
        return (
          <div className="space-y-3">
            {question.options?.map((option) => (
              <label
                key={option.value}
                className="option-sparkle relative flex cursor-pointer items-start space-x-3 rounded-card border border-rose-light bg-surface/50 p-4"
              >
                <input
                  type="checkbox"
                  value={option.value}
                  checked={Array.isArray(answer) && answer.includes(option.value)}
                  onChange={(e) => {
                    const currentValues = Array.isArray(answer) ? answer : [];
                    if (e.target.checked) {
                      updateAnswer(question.id, [...currentValues, option.value]);
                    } else {
                      updateAnswer(
                        question.id,
                        currentValues.filter((v: string) => v !== option.value)
                      );
                    }
                  }}
                  className="mt-1 accent-rose focus:ring-rose"
                />
                <div className="flex-1">
                  <div className="font-medium text-charcoal">{option.label}</div>
                </div>
              </label>
            ))}
          </div>
        );

      case "number":
        return (
          <input
            type="number"
            min={question.validation?.min}
            max={question.validation?.max}
            value={String(answer || "")}
            onChange={(e) => updateAnswer(question.id, parseInt(e.target.value) || "")}
            className="w-full rounded-card border border-rose-light bg-surface px-4 py-3 text-charcoal focus:border-transparent focus:outline-none focus:ring-2 focus:ring-rose/40"
            placeholder="Enter your age"
          />
        );

      case "text":
        return (
          <textarea
            value={String(answer || "")}
            onChange={(e) => updateAnswer(question.id, e.target.value)}
            rows={4}
            className="w-full resize-none rounded-card border border-rose-light bg-surface px-4 py-3 text-charcoal focus:border-transparent focus:outline-none focus:ring-2 focus:ring-rose/40"
            placeholder={
              question.id === "current_products"
                ? "e.g., Cetaphil Gentle Cleanser, Niacinamide serum, SPF 50 sunscreen"
                : "e.g., Fragrance, Alcohol, Salicylic Acid"
            }
          />
        );

      default:
        return null;
    }
  };

  return (
    <div className="relative mx-auto max-w-2xl px-6 py-8">
      <div className="mb-2 inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-rose">
        <Sparkles className="h-3.5 w-3.5" />
        Glow constellation
      </div>

      {/* Sparkle progress */}
      <div className="mb-8">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm text-muted">
            Question {currentStep + 1} of {QUIZ_QUESTIONS.length}
          </span>
          <span className="text-sm text-muted">{Math.round(progress)}% Complete</span>
        </div>
        <div className="constellation-track">
          <div className="constellation-fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="mt-3 flex justify-between px-0.5">
          {QUIZ_QUESTIONS.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 w-1.5 rounded-full transition-colors ${
                i <= currentStep ? "bg-gold shadow-[0_0_8px_rgb(var(--color-gold)/0.7)]" : "bg-rose-light"
              }`}
              aria-hidden
            />
          ))}
        </div>
      </div>

      <div className="glow-card animate-fade-up p-8">
        <div className="mb-6">
          <h2 className="mb-2 font-display text-2xl text-charcoal">{currentQuestion.title}</h2>
          {currentQuestion.subtitle && (
            <p className="text-sm text-muted">{currentQuestion.subtitle}</p>
          )}
        </div>

        <div className="mb-6">{renderQuestionInput(currentQuestion)}</div>

        {errors[currentQuestion.id] && (
          <div className="mb-4 text-sm text-rose-dark">{errors[currentQuestion.id]}</div>
        )}

        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={handlePrevious}
            disabled={currentStep === 0}
            className="flex items-center space-x-2"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Previous</span>
          </Button>

          <Button onClick={handleNext} className="cta-sparkle flex items-center space-x-2 border-0">
            <span>{isLastStep ? "Unlock my glow card" : "Next"}</span>
            {isLastStep ? <Sparkles className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {errors.general && (
        <div className="mt-4 rounded-card bg-rose-light p-4 text-sm text-rose-dark">
          {errors.general}
        </div>
      )}
    </div>
  );
}
