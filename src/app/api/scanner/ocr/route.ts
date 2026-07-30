export const dynamic = "force-dynamic";
export const maxDuration = 120;

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { extractProductFromLabel } from "@/lib/sera";
import { getAuthContext } from "@/lib/supabase/server";

const bodySchema = z.object({
  image_base64: z.string().min(20),
});

export async function POST(req: NextRequest) {
  try {
    const { user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    const json = await req.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "image_base64 is required" },
        { status: 400 }
      );
    }

    try {
      const extracted = await extractProductFromLabel(parsed.data.image_base64);
      const product_name = (extracted.product_name || "").trim();
      const brand = (extracted.brand || "").trim() || "Unknown";
      const ingredients = Array.isArray(extracted.ingredients)
        ? extracted.ingredients.map(String).filter(Boolean)
        : [];

      return NextResponse.json({
        success: true,
        extracted: {
          product_name,
          brand,
          ingredients,
          confidence: typeof extracted.confidence === "number" ? extracted.confidence : 0,
          notes: extracted.notes || "",
        },
        needs_manual_entry: !product_name,
      });
    } catch (visionError) {
      console.warn("[/api/scanner/ocr] vision unavailable:", visionError);
      return NextResponse.json({
        success: true,
        extracted: {
          product_name: "",
          brand: "Unknown",
          ingredients: [],
          confidence: 0,
          notes: "Vision model unavailable — enter product details manually.",
        },
        needs_manual_entry: true,
        vision_error:
          visionError instanceof Error ? visionError.message : "Vision model unavailable",
      });
    }
  } catch (error) {
    console.error("[/api/scanner/ocr]", error);
    return NextResponse.json(
      { success: false, error: "Failed to process label image" },
      { status: 500 }
    );
  }
}
