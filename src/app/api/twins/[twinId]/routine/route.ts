export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export async function GET(
  _req: NextRequest,
  { params }: { params: { twinId: string } }
) {
  try {
    const { user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const admin = getSupabaseAdmin();
    const { data: profile } = await admin
      .from("skin_profiles")
      .select("id, user_id, skin_type, concerns")
      .eq("id", params.twinId)
      .maybeSingle();

    if (!profile) {
      return NextResponse.json({ error: "Twin not found" }, { status: 404 });
    }

    const { data: routines } = await admin
      .from("routines")
      .select("am_routine, pm_routine, weekly_treatments, skin_summary")
      .eq("user_id", profile.user_id)
      .order("created_at", { ascending: false })
      .limit(1);

    const routine = routines?.[0];
    const anonymizeSteps = (steps: unknown) =>
      (Array.isArray(steps) ? steps : []).map((s: any, idx: number) => ({
        step: s.step || idx + 1,
        category: s.category || s.step_name || "Step",
        product_type: s.primary_product?.name
          ? "Brand product (hidden)"
          : s.product || "Product",
        why: s.why_this_step || s.why || s.reason || "",
      }));

    return NextResponse.json({
      success: true,
      twin: {
        skin_type: profile.skin_type,
        concerns: profile.concerns,
      },
      routine: {
        summary: routine?.skin_summary || null,
        am: anonymizeSteps(routine?.am_routine),
        pm: anonymizeSteps(routine?.pm_routine),
        weekly: anonymizeSteps(routine?.weekly_treatments),
      },
    });
  } catch (error) {
    console.error("[/api/twins/[twinId]/routine]", error);
    return NextResponse.json({ error: "Failed to load twin routine" }, { status: 500 });
  }
}
