export const ANON_SESSION_COOKIE = "glow_anon_session" as const;

export const QUIZ_RESULTS_STORAGE_KEY = "glowai:quiz-results:v1" as const;

/** Seven-day retention for anonymous quiz results when the user skips sign-in */
export const QUIZ_RESULTS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type StoredQuizBundle = {
  savedAt: string;
  skinProfile: unknown;
  routine: unknown;
};

export function isQuizBundleFresh(bundle: StoredQuizBundle): boolean {
  const saved = Date.parse(bundle.savedAt);
  if (Number.isNaN(saved)) return false;
  return Date.now() - saved <= QUIZ_RESULTS_TTL_MS;
}

export function saveQuizBundle(bundle: Omit<StoredQuizBundle, "savedAt">): void {
  if (typeof window === "undefined") return;
  try {
    const payload: StoredQuizBundle = {
      ...bundle,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(QUIZ_RESULTS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* quota / private mode */
  }
}

export function loadQuizBundle(): StoredQuizBundle | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(QUIZ_RESULTS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredQuizBundle;
    if (!parsed?.routine || !isQuizBundleFresh(parsed)) {
      localStorage.removeItem(QUIZ_RESULTS_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearQuizBundle(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(QUIZ_RESULTS_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
