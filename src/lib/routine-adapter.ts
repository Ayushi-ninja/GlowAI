import { detectPlatform } from "@/lib/affiliate";
import type { Routine, RoutineStep } from "@/lib/ai/recommendation-engine";

type SeraProduct = {
  name?: string;
  brand?: string;
  price_inr?: number;
  where_to_buy?: string;
  buy_url?: string;
  key_ingredients?: string[];
  reason?: string;
  platform?: string;
  category?: string;
};

type SeraStep = {
  step?: number;
  step_number?: number;
  category?: string;
  step_name?: string;
  why_this_step?: string;
  instructions?: string;
  primary_product?: SeraProduct;
  product?: SeraProduct;
  budget_alternative?: SeraProduct;
  when_to_use?: string;
};

function mapProduct(product?: SeraProduct, category = "skincare") {
  if (!product?.name) {
    return {
      name: "Product",
      brand: product?.brand || "",
      category,
      price_inr: product?.price_inr || 0,
      buy_url: product?.buy_url || "",
      platform: (product?.platform ||
        detectPlatform(product?.buy_url || "") ||
        "nykaa") as "nykaa" | "amazon" | "myntra",
      key_ingredients: product?.key_ingredients || [],
      reason: product?.reason || "",
      curated: false,
    };
  }

  return {
    name: product.name,
    brand: product.brand || "",
    category: product.category || category,
    price_inr: product.price_inr || 0,
    buy_url: product.buy_url || "",
    platform: (product.platform ||
      detectPlatform(product.buy_url || "") ||
      "nykaa") as "nykaa" | "amazon" | "myntra",
    key_ingredients: product.key_ingredients || [],
    reason: product.reason || "",
    curated: false,
  };
}

function mapStep(step: SeraStep, index: number, when: "AM" | "PM"): RoutineStep {
  const product = step.product || step.primary_product;
  return {
    step_number: step.step_number || step.step || index + 1,
    step_name: step.step_name || step.category || `Step ${index + 1}`,
    product: mapProduct(product, step.category || "skincare"),
    budget_alternative: step.budget_alternative
      ? mapProduct(step.budget_alternative, step.category || "skincare")
      : undefined,
    instructions: step.instructions || step.why_this_step || "",
    when_to_use: step.when_to_use || when,
  };
}

function mapSteps(steps: SeraStep[] | undefined, when: "AM" | "PM"): RoutineStep[] {
  if (!steps?.length) return [];
  // Always normalize — Sera returns primary_product / category; UI expects product / step_name.
  return steps.map((step, i) => mapStep(step, i, when));
}

export function normalizeRoutineForDisplay(raw: Record<string, unknown>): Routine {
  const amSource = (raw.am_steps || raw.am_routine) as SeraStep[] | undefined;
  const pmSource = (raw.pm_steps || raw.pm_routine) as SeraStep[] | undefined;

  return {
    skin_summary: String(raw.skin_summary || ""),
    am_steps: mapSteps(amSource, "AM"),
    pm_steps: mapSteps(pmSource, "PM"),
    weekly_treatments: Array.isArray(raw.weekly_treatments)
      ? (raw.weekly_treatments as Routine["weekly_treatments"])
      : [],
    ingredient_warnings: Array.isArray(raw.ingredient_warnings)
      ? (raw.ingredient_warnings as Routine["ingredient_warnings"])
      : [],
    pro_tips: Array.isArray(raw.pro_tips)
      ? raw.pro_tips
          .map((tip) => {
            if (typeof tip === "string") return tip;
            if (tip && typeof tip === "object") {
              const obj = tip as {
                tip?: string;
                text?: string;
                reason?: string;
                message?: string;
              };
              const main = obj.tip || obj.text || obj.message || "";
              if (main && obj.reason && obj.reason !== main) {
                return `${main} — ${obj.reason}`;
              }
              return main || obj.reason || "";
            }
            return String(tip ?? "");
          })
          .filter(Boolean)
      : [],
  };
}
