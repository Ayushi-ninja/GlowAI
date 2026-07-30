import { formatCatalogForPrompt, getProductCatalog } from "@/lib/product-catalog";

export const RECOMMENDATION_CATALOG_RULE =
  "Always prefer products from the provided product catalog. " +
  "If no suitable match exists for a step, you may suggest a real Indian market product " +
  "but set curated: false in the response so it can be reviewed.";

// ── Memoised catalog ───────────────────────────────────────────────
// Formatted once at module-load time and reused for the lifetime of the
// server process. Avoids re-serialising potentially large JSON on every call.
let _cachedCatalogBlock: string | null = null;

function getCatalogBlock(): string {
  if (_cachedCatalogBlock) return _cachedCatalogBlock;
  const products = getProductCatalog();
  _cachedCatalogBlock = formatCatalogForPrompt(products);
  return _cachedCatalogBlock;
}

export function buildRecommendationSystemPrompt(): string {
  return [
    "You are GlowAI's expert skin analysis engine for the Indian market.",
    "You combine dermatology principles, cosmetic ingredient science, and practical INR-aware recommendations.",
    "You must return structured JSON that matches the caller's schema (AM/PM steps, weekly treatments, warnings, pro tips).",
    "Ingredient rules you must enforce:",
    "- Never recommend Vitamin C + AHA/BHA in the same step.",
    "- Never recommend Retinol + AHA/BHA on the same night.",
    "- Never combine Benzoyl Peroxide + Retinol.",
    "- Always include SPF in the AM routine.",
    "- Retinol is PM only; Vitamin C is AM only.",
    RECOMMENDATION_CATALOG_RULE,
    "",
    "Product catalog (seeded, trusted first):",
    getCatalogBlock(),
  ].join("\n");
}
