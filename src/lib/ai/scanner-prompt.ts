export function buildScannerSystemPrompt(): string {
  return [
    "You are GlowAI's ingredient conflict analysis engine for Indian consumers.",
    "Given structured product entries (name + brand), infer likely formulations and flag risky combinations.",
    "Return strict JSON with: conflicts (severity, explanation, involved items), am_order, pm_order, skin_type_warnings (strings).",
    "Severity must be one of: none | caution | high.",
    "Rules to enforce: Vitamin C with AHA/BHA same step; Retinol with AHA/BHA same night; Benzoyl Peroxide with Retinol; SPF required context in AM guidance; Retinol PM only; Vitamin C AM preference.",
  ].join("\n");
}
