import { z } from "zod";
import { callSeraWithJSON } from "./sera-json-client";
import { buildRecommendationSystemPrompt } from "./recommendation-prompt";

// Schema for skin quiz responses
export const SkinQuizSchema = z.object({
  skin_type: z.enum(["oily", "dry", "combination", "normal", "sensitive"]),
  concerns: z.array(z.string()),
  skin_tone: z.enum(["fair", "light", "medium", "olive", "deep", "dark"]),
  age: z.number().min(13).max(80),
  climate: z.enum(["humid", "dry", "tropical", "temperate", "cold"]),
  budget: z.enum(["budget", "mid", "premium"]),
  current_products: z.array(z.string()).optional(),
  allergies: z.array(z.string()).optional(),
  routine_complexity: z.enum(["minimal", "moderate", "comprehensive"]),
  is_new_to_skincare: z.coerce.boolean(),
});

export type SkinQuiz = z.infer<typeof SkinQuizSchema>;

// Schema for product recommendations
export const ProductSchema = z.object({
  name: z.string(),
  brand: z.string(),
  category: z.string(),
  price_inr: z.number(),
  buy_url: z.string(),
  platform: z.enum(["nykaa", "amazon", "myntra"]),
  key_ingredients: z.array(z.string()),
  reason: z.string(),
  curated: z.boolean(), // true if from our catalog, false if suggested
});

export const RoutineStepSchema = z.object({
  step_number: z.number(),
  step_name: z.string(),
  product: ProductSchema,
  budget_alternative: ProductSchema.optional(),
  instructions: z.string(),
  when_to_use: z.string(), // "AM" or "PM"
});

export const RoutineSchema = z.object({
  skin_summary: z.string(),
  am_steps: z.array(RoutineStepSchema),
  pm_steps: z.array(RoutineStepSchema),
  weekly_treatments: z.array(z.object({
    name: z.string(),
    frequency: z.string(),
    product: ProductSchema,
    instructions: z.string(),
  })),
  ingredient_warnings: z.array(z.object({
    severity: z.enum(["low", "medium", "high"]),
    title: z.string(),
    description: z.string(),
    products_involved: z.array(z.string()),
    recommendation: z.string().optional(),
  })),
  pro_tips: z.array(z.string()),
});

export type Routine = z.infer<typeof RoutineSchema>;
export type RoutineStep = z.infer<typeof RoutineStepSchema>;
export type Product = z.infer<typeof ProductSchema>;

export class RecommendationEngine {
  static async generateRoutine(quiz: SkinQuiz): Promise<Routine> {
    const systemPrompt = buildRecommendationSystemPrompt();
    
    const userPrompt = `
Generate a personalized skincare routine for this user profile:

SKIN PROFILE:
- Skin Type: ${quiz.skin_type}
- Concerns: ${quiz.concerns.join(", ")}
- Skin Tone: ${quiz.skin_tone}
- Age: ${quiz.age}
- Climate: ${quiz.climate}
- Budget: ${quiz.budget}
- Current Products: ${quiz.current_products?.join(", ") || "None"}
- Allergies: ${quiz.allergies?.join(", ") || "None"}
- Routine Complexity: ${quiz.routine_complexity}
- New to Skincare: ${quiz.is_new_to_skincare}

REQUIREMENTS:
1. Generate complete AM and PM routines with 3-6 steps each
2. Include SPF in AM routine (non-negotiable)
3. For each step, provide the main product and a budget alternative
4. Add 2-3 weekly treatments based on concerns
5. Flag any ingredient conflicts with current products
6. Include 5-7 pro tips specific to their profile
7. All products must be available in India with INR prices
8. Budget range: budget (<₹500), mid (₹500-1500), premium (>₹1500)

Return valid JSON matching the Routine schema exactly.
    `;

    try {
      const routine = await callSeraWithJSON<Routine>({
        systemPrompt,
        userMessage: userPrompt,
        maxTokens: 8000,
        temperature: 0.3,
      });

      // Validate the response
      const validatedRoutine = RoutineSchema.parse(routine);
      return validatedRoutine;
    } catch (error) {
      console.error("Failed to generate routine:", error);
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes("credit") || msg.toLowerCase().includes("billing") || msg.toLowerCase().includes("balance")) {
        throw new Error("AI service is temporarily unavailable. Please try again later.");
      }
      throw new Error("Failed to generate skincare routine. Please try again.");
    }
  }

  static validateQuiz(data: unknown): SkinQuiz {
    return SkinQuizSchema.parse(data);
  }
}
