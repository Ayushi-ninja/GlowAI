export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

function normalizeTip(tip: unknown): string {
  if (typeof tip === "string") return tip;
  if (tip && typeof tip === "object") {
    const obj = tip as { tip?: string; text?: string; message?: string; reason?: string };
    const main = obj.tip || obj.text || obj.message || "";
    if (main && obj.reason && obj.reason !== main) return `${main} — ${obj.reason}`;
    return main || obj.reason || "";
  }
  return String(tip ?? "");
}

function normalizeRoutine(raw: Record<string, unknown>) {
  const tips = Array.isArray(raw.pro_tips) ? raw.pro_tips.map(normalizeTip).filter(Boolean) : [];
  return {
    id: raw.id,
    skin_summary: raw.skin_summary || "",
    am_steps: (raw.am_steps || raw.am_routine || []) as unknown[],
    pm_steps: (raw.pm_steps || raw.pm_routine || []) as unknown[],
    weekly_treatments: (raw.weekly_treatments || []) as unknown[],
    ingredient_warnings: (raw.ingredient_warnings || []) as unknown[],
    pro_tips: tips,
    generated_at: raw.generated_at || raw.created_at || null,
    is_active: raw.is_active !== false,
  };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const slug = params.slug;

    if (!slug) {
      return NextResponse.json(
        { error: "Influencer slug is required" },
        { status: 400 }
      );
    }

    const supabase = createSupabaseServerClient();

    const { data: influencer } = await supabase
      .from("influencers")
      .select("id, user_id, verified")
      .eq("storefront_slug", slug)
      .maybeSingle();

    if (!influencer?.user_id) {
      return NextResponse.json(
        { error: "Influencer not found" },
        { status: 404 }
      );
    }

    // Storefront is public; use admin to read the influencer's showcase routines
    // (RLS only allows owners to read their own rows).
    const admin = getSupabaseAdmin();
    let query = admin
      .from("routines")
      .select("*")
      .eq("user_id", influencer.user_id)
      .order("generated_at", { ascending: false })
      .limit(5);

    let { data: routines, error } = await query;

    if (error) {
      const fallback = await admin
        .from("routines")
        .select("*")
        .eq("user_id", influencer.user_id)
        .order("created_at", { ascending: false })
        .limit(5);
      routines = fallback.data;
      error = fallback.error;
    }

    if (error) throw error;

    const active = (routines || [])
      .filter((r) => r.is_active !== false)
      .map((r) => normalizeRoutine(r as Record<string, unknown>));

    return NextResponse.json({
      success: true,
      routines: active,
    });
  } catch (error) {
    console.error("Error fetching influencer routines:", error);
    return NextResponse.json(
      { error: "Failed to fetch routines" },
      { status: 500 }
    );
  }
}
