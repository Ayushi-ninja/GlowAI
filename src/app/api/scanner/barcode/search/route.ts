export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { lookupBarcodeProduct } from "@/lib/scanner/barcode-lookup";

const barcodeSearchSchema = z.object({
  barcode: z.string().trim().regex(/^\d{8,14}$/, "Barcode must contain 8 to 14 digits"),
});

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const json = await request.json();
    const parsed = barcodeSearchSchema.safeParse({
      barcode: typeof json?.barcode === "string" ? json.barcode.replace(/[^0-9]/g, "") : "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid barcode format", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const barcode = parsed.data.barcode;

    // Prefer local catalog if a products table has this barcode
    try {
      const { data: catalog } = await supabase
        .from("products")
        .select("*")
        .eq("barcode", barcode)
        .maybeSingle();

      if (catalog) {
        return NextResponse.json({
          success: true,
          barcode,
          product: {
            id: catalog.id,
            name: catalog.name,
            brand: catalog.brand,
            barcode,
            category: catalog.category || "skincare",
            price_inr: catalog.price_inr || 0,
            buy_url: catalog.buy_url || "#",
            platform: catalog.platform || "GlowAI catalog",
            ingredients: catalog.ingredients || [],
            skin_types: catalog.skin_types || [],
            concerns: catalog.concerns || [],
            description: catalog.description,
            source: "catalog",
          },
          is_available: true,
        });
      }
    } catch {
      // products table may not exist — continue to open data
    }

    const { product, sourceTried } = await lookupBarcodeProduct(barcode);

    if (!product) {
      return NextResponse.json({
        success: true,
        barcode,
        product: null,
        is_available: false,
        error: "No product found for this barcode in Open Beauty Facts / Open Food Facts.",
        sourceTried,
        next_step: "Try another barcode, or paste ingredients into the Ingredient Scanner.",
      });
    }

    return NextResponse.json({
      success: true,
      barcode,
      product,
      is_available: true,
      confidence: 0.9,
      sourceTried,
    });
  } catch (error) {
    console.error("[/api/scanner/barcode/search]", error);
    return NextResponse.json({ error: "Failed to search barcode" }, { status: 500 });
  }
}
