import { z } from "zod";
import { callSeraWithJSON } from "./sera-json-client";
import { buildScannerSystemPrompt } from "./scanner-prompt";

// Schema for ingredient scanner input
export const ScannerInputSchema = z.object({
  products: z.array(z.string()).min(2).max(6),
  user_skin_type: z.enum(["oily", "dry", "combination", "normal", "sensitive"]).optional(),
});

export type ScannerInput = z.infer<typeof ScannerInputSchema>;

// Schema for ingredient conflicts
export const ConflictSchema = z.object({
  severity: z.enum(["none", "caution", "high"]),
  title: z.string(),
  explanation: z.string(),
  involved_products: z.array(z.string()),
  recommendation: z.string(),
});

// Schema for layering order
export const LayeringStepSchema = z.object({
  step_number: z.number(),
  product_name: z.string(),
  wait_time: z.string().optional(), // e.g., "2-3 minutes", "30 seconds"
  notes: z.string().optional(),
});

// Schema for scanner results
export const ScannerResultSchema = z.object({
  conflicts: z.array(ConflictSchema),
  am_order: z.array(LayeringStepSchema),
  pm_order: z.array(LayeringStepSchema),
  skin_type_warnings: z.array(z.string()),
  general_tips: z.array(z.string()),
  overall_safety_score: z.number().min(0).max(10), // 0 = dangerous, 10 = completely safe
});

export type ScannerResult = z.infer<typeof ScannerResultSchema>;

export class IngredientScanner {
  static async scanIngredients(input: ScannerInput): Promise<ScannerResult> {
    const systemPrompt = buildScannerSystemPrompt();
    
    const userPrompt = `
Analyze these skincare products for ingredient conflicts and optimal layering:

PRODUCTS TO ANALYZE:
${input.products.map((product, index) => `${index + 1}. ${product}`).join("\n")}

USER SKIN TYPE: ${input.user_skin_type || "Not specified"}

ANALYSIS REQUIREMENTS:
1. Check for dangerous ingredient interactions (Vitamin C + AHA/BHA, Retinol + AHA/BHA, Benzoyl Peroxide + Retinol, etc.)
2. Determine optimal layering order for AM and PM routines
3. Flag ingredients that may not suit the user's skin type
4. Provide practical usage tips and wait times between layers
5. Calculate overall safety score (0-10)
6. Explain conflicts in simple, clear language

CRITICAL RULES:
- Vitamin C and AHA/BHA should not be used in the same step
- Retinol and AHA/BHA should not be used on the same night
- Benzoyl Peroxide degrades Retinol - never combine
- SPF is essential in AM routines
- Retinol is PM only; Vitamin C prefers AM use
- Consider pH conflicts and formulation compatibility

Return valid JSON matching the ScannerResult schema exactly.
    `;

    try {
      const result = await callSeraWithJSON<ScannerResult>({
        systemPrompt,
        userMessage: userPrompt,
        maxTokens: 3000,
        temperature: 0.2, // Lower temperature for more consistent safety analysis
      });

      // Validate the response
      const validatedResult = ScannerResultSchema.parse(result);
      return validatedResult;
    } catch (error) {
      console.error("Failed to scan ingredients:", error);
      throw new Error("Failed to analyze ingredient conflicts. Please try again.");
    }
  }

  static validateInput(data: unknown): ScannerInput {
    return ScannerInputSchema.parse(data);
  }

  // Helper method to generate shareable summary
  static generateShareableSummary(result: ScannerResult): string {
    const highConflicts = result.conflicts.filter(c => c.severity === "high");
    const cautionConflicts = result.conflicts.filter(c => c.severity === "caution");
    
    let summary = `GlowAI Ingredient Analysis\n`;
    summary += `Safety Score: ${result.overall_safety_score}/10\n\n`;
    
    if (highConflicts.length > 0) {
      summary += `⚠️  HIGH RISK CONFLICTS (${highConflicts.length}):\n`;
      highConflicts.forEach((conflict, index) => {
        summary += `${index + 1}. ${conflict.title}\n`;
        summary += `   ${conflict.explanation}\n`;
        summary += `   💡 ${conflict.recommendation}\n\n`;
      });
    }
    
    if (cautionConflicts.length > 0) {
      summary += `⚡ CAUTIONS (${cautionConflicts.length}):\n`;
      cautionConflicts.forEach((conflict, index) => {
        summary += `${index + 1}. ${conflict.title}\n`;
        summary += `   ${conflict.explanation}\n\n`;
      });
    }
    
    if (highConflicts.length === 0 && cautionConflicts.length === 0) {
      summary += `✅ No major conflicts detected!\n`;
    }
    
    summary += `\n🔗 Get your free ingredient analysis at glowai.com`;
    
    return summary;
  }
}
