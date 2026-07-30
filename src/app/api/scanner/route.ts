import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { scanIngredients } from "@/lib/sera";
import { checkScannerLimit } from "@/lib/rate-limit";
import { getAuthContext } from "@/lib/supabase/server";
import { getClientIp, hashIp } from "@/lib/client-ip";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const scannerBodySchema = z.object({
  products: z
    .array(
      z.object({
        name: z.string().min(1),
        brand: z.string().min(1),
      })
    )
    .min(1)
    .max(6),
  skinType: z.enum(["oily", "dry", "combination", "normal", "sensitive"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parseResult = scannerBodySchema.safeParse(json);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: "Invalid request", details: parseResult.error.flatten() },
        { status: 400 }
      );
    }
    const { products, skinType } = parseResult.data;

    // Allow a single product from mobile OCR/photo flow by pairing with a placeholder
    const normalizedProducts =
      products.length === 1
        ? [products[0], { name: "Current routine base", brand: "User" }]
        : products;

    const { supabase, user } = await getAuthContext();
    const userId = user?.id || null;

    const rawIp = getClientIp(req);
    const salt = process.env.SCANNER_IP_SALT;
    const ip = salt ? hashIp(rawIp, salt) : rawIp;

    const credit = await checkScannerLimit(userId, ip);
    if (!credit.allowed) {
      return NextResponse.json(
        { success: false, error: "Daily scan limit reached. Upgrade to Glow Pro.", upgradeUrl: "/pro" },
        { status: 429 }
      );
    }

    const scan = await scanIngredients(normalizedProducts, skinType);

    await supabase.from("scanner_usage").insert({
      user_id: userId,
      ip_address: ip,
      products_scanned: normalizedProducts,
    });

    return NextResponse.json({ success: true, scan });
  } catch (err) {
    console.error("[/api/scanner]", err);
    return NextResponse.json(
      { success: false, error: "Sera is thinking — please try again in a moment." },
      { status: 500 }
    );
  }
}
