/** After Dark window: 10pm–5am local time. */
export function isAfterDark(date = new Date()): boolean {
  const hour = date.getHours();
  return hour >= 22 || hour < 5;
}

export const DARK_PROMPTS = [
  "I slept in my makeup tonight 😔",
  "I picked at my skin again",
  "I haven't done my routine in days",
  "I'm breaking out and panicking",
  "I used way too many products",
] as const;
