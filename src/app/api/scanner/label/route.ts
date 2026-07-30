export const dynamic = "force-dynamic";
export const maxDuration = 300;

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";
import { analyzeLabelIngredients } from "@/lib/sera";

const schema = z.object({
  ingredients: z.array(z.string().min(1)).min(1).max(120),
  skinProfile: z.record(z.unknown()).optional().default({}),
  product_name: z.string().optional(),
  brand: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = schema.parse(await req.json());

    let skinProfile = body.skinProfile;
    if (!skinProfile || Object.keys(skinProfile).length === 0) {
      const { data } = await supabase
        .from("skin_profiles")
        .select("skin_type, concerns, skin_tone, age, climate, budget, allergies")
        .eq("user_id", user.id)
        .maybeSingle();
      skinProfile = data || {};
    }

    const analysis = await analyzeLabelIngredients(body.ingredients, skinProfile);

    return NextResponse.json({
      success: true,
      analysis,
      ingredients: body.ingredients,
      product_name: body.product_name,
      brand: body.brand,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid ingredients payload", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[/api/scanner/label]", error);
    return NextResponse.json(
      { error: "Label analysis failed. Is Sera running?" },
      { status: 500 }
    );
  }
}
