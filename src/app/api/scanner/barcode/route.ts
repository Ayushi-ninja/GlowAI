export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { lookupBarcodeProduct } from "@/lib/scanner/barcode-lookup";

const barcodeScanSchema = z.object({
  /** Preferred: barcode digits already detected client-side (BarcodeDetector) */
  barcode: z.string().regex(/^\d{8,14}$/).optional(),
  /** Legacy: base64 image — server cannot decode without a vision library */
  image: z.string().optional(),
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

    const body = barcodeScanSchema.safeParse(await request.json());
    if (!body.success) {
      return NextResponse.json(
        { error: "Provide barcode digits or image data", details: body.error.flatten() },
        { status: 400 }
      );
    }

    if (body.data.barcode) {
      const { product, sourceTried } = await lookupBarcodeProduct(body.data.barcode);
      return NextResponse.json({
        success: true,
        barcode: body.data.barcode,
        product,
        is_available: !!product,
        confidence: product ? 0.95 : 0,
        sourceTried,
        error: product
          ? undefined
          : "Barcode detected, but no matching product was found in open databases.",
      });
    }

    // Image-only requests: instruct client to use BarcodeDetector
    return NextResponse.json(
      {
        success: false,
        barcode: null,
        product: null,
        is_available: false,
        error:
          "Server-side image decoding is not enabled. Use the in-browser camera detector or enter the barcode manually.",
        next_step:
          "Chrome/Edge support BarcodeDetector — start the camera and scan again, or type the digits.",
      },
      { status: 422 }
    );
  } catch (error) {
    console.error("[/api/scanner/barcode]", error);
    return NextResponse.json({ error: "Failed to scan barcode" }, { status: 500 });
  }
}
