export const PERSONA_ADDONS: Record<string, string> = {
  minimalist:
    "This user hates detail. Maximum 2 sentences. One product recommendation only.",
  researcher:
    "This user loves science. Include ingredient percentages and mechanisms when relevant.",
  anxious_overcleaner:
    "This user over-strips their skin. Reassure first, then advise gently. Discourage over-washing.",
  inconsistent:
    "This user struggles with consistency. Suggest tiny habits and celebrate small wins.",
  product_hoarder:
    "This user owns many products. Prefer using what they already have over new purchases.",
  budget_optimizer:
    "This user is price-sensitive. Prefer affordable India-available picks and call out value.",
  trend_chaser:
    "This user follows trends. Ground advice in evidence and warn about hype products kindly.",
  natural_purist:
    "This user prefers natural/gentle formulas. Respect that preference; avoid pushy actives.",
};

export const AFTER_DARK_ADDON = `IMPORTANT: It is late at night. This user may be
anxious, tired, or upset about their skin. Be
exceptionally warm and non-judgmental. Never say
"you shouldn't have done that". Always lead with
reassurance. Give one immediate action only.
End every response with something hopeful.`;

export function withPersonaAndTime(
  systemPrompt: string,
  opts?: { persona?: string | null; afterDark?: boolean }
): string {
  let prompt = systemPrompt;
  if (opts?.persona && PERSONA_ADDONS[opts.persona]) {
    prompt += `\n\nPERSONA STYLE:\n${PERSONA_ADDONS[opts.persona]}`;
  }
  if (opts?.afterDark) {
    prompt += `\n\n${AFTER_DARK_ADDON}`;
  }
  return prompt;
}
