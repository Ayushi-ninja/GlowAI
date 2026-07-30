const fs = require("fs");
const path = "E:/New Projects/GlowAI/src/lib/ai/virtual-dermatologist.ts";
let text = fs.readFileSync(path, "utf8");
const startMarker = "  private async performPhotoAnalysis(photoUrl: string): Promise<PhotoAnalysisResult> {";
const endMarker = "  private generateFindingsFromAnalysis(analysis: PhotoAnalysisResult): string[] {";
const start = text.indexOf(startMarker);
const end = text.indexOf(endMarker);
if (start < 0 || end < 0) {
  console.error("markers not found", start, end);
  process.exit(1);
}
const newFn = `  private async performPhotoAnalysis(photoUrl: string): Promise<PhotoAnalysisResult> {
    const hasValidUrl =
      typeof photoUrl === "string" &&
      photoUrl.trim().length > 0 &&
      (photoUrl.startsWith("http://") ||
        photoUrl.startsWith("https://") ||
        photoUrl.startsWith("data:image/"));

    if (!hasValidUrl) {
      return {
        ...this.getDefaultAnalysis(),
        is_simulated: true,
        disclaimer:
          SIMULATED_ANALYSIS_DISCLAIMER + " (No valid image URL was provided.)",
      };
    }

    try {
      let base64 = "";
      if (photoUrl.startsWith("data:image/")) {
        base64 = photoUrl.replace(/^data:image\\/[a-zA-Z+]+;base64,/, "");
      } else {
        const imgRes = await fetch(photoUrl);
        if (!imgRes.ok) throw new Error(\`Failed to fetch photo (\${imgRes.status})\`);
        const buf = Buffer.from(await imgRes.arrayBuffer());
        base64 = buf.toString("base64");
      }

      const { analyzeSkinPhotoVision } = await import("@/lib/sera");
      const vision = await analyzeSkinPhotoVision(base64);

      return {
        skin_type: vision.skin_type || "combination",
        concerns: vision.concerns.length ? vision.concerns : ["uneven_tone"],
        severity_scores: {
          acne: vision.severity_scores.acne ?? 0,
          uneven_tone: vision.severity_scores.uneven_tone ?? 0,
          large_pores: vision.severity_scores.pores ?? 0,
          oiliness: vision.severity_scores.oiliness ?? 0,
          hydration: vision.severity_scores.hydration ?? 0,
        },
        detected_conditions: vision.detected_conditions,
        skin_health_score: vision.overall_score,
        confidence: vision.confidence,
        analysis_timestamp: new Date().toISOString(),
        recommendations: vision.recommendations,
        is_simulated: false,
        disclaimer: VISION_ANALYSIS_DISCLAIMER,
      };
    } catch (error) {
      console.warn("[VirtualDermatologist] vision failed, using demo fallback:", error);
      return {
        skin_type: "combination",
        concerns: ["acne", "uneven_tone", "large_pores"],
        severity_scores: {
          acne: 6,
          uneven_tone: 4,
          large_pores: 5,
          oiliness: 7,
          hydration: 3,
        },
        detected_conditions: ["mild_acne", "post_inflammatory_hyperpigmentation"],
        skin_health_score: 0,
        confidence: 0,
        analysis_timestamp: new Date().toISOString(),
        is_simulated: true,
        disclaimer:
          SIMULATED_ANALYSIS_DISCLAIMER +
          " (Vision model unavailable — set SERA_VISION_MODEL / Ollama.)",
      };
    }
  }

`;
fs.writeFileSync(path, text.slice(0, start) + newFn + text.slice(end));
console.log("patched", start, end);
