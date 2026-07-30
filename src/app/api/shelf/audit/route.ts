export const dynamic = "force-dynamic";
export const maxDuration = 300;

import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { auditUserShelf } from "@/lib/sera";

export async function POST() {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data: products, error } = await supabase
      .from("user_shelf")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!products?.length) {
      return NextResponse.json(
        { error: "Add products to your shelf before auditing" },
        { status: 400 }
      );
    }

    const { data: skinProfile } = await supabase
      .from("skin_profiles")
      .select("skin_type, concerns, skin_tone, age, climate, budget, allergies")
      .eq("user_id", user.id)
      .maybeSingle();

    const audit = await auditUserShelf(products, skinProfile || undefined);
    return NextResponse.json({ success: true, audit, product_count: products.length });
  } catch (error) {
    console.error("[/api/shelf/audit]", error);
    return NextResponse.json(
      { error: "Shelf audit failed. Is Sera running?" },
      { status: 500 }
    );
  }
}
