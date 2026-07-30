export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { buildSkinEmbedding, embeddingToPgVector } from "@/lib/twins/embedding";

/** Generate / refresh 384-dim skin embedding after quiz. */
export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    let profileId: string | null = null;
    let profileRow: Record<string, unknown> | null = null;

    const body = await req.json().catch(() => ({}));
    if (body?.skin_profile_id) {
      const { data } = await supabase
        .from("skin_profiles")
        .select("*")
        .eq("id", body.skin_profile_id)
        .eq("user_id", user.id)
        .maybeSingle();
      profileRow = data;
      profileId = data?.id || null;
    }

    if (!profileRow) {
      const { data } = await supabase
        .from("skin_profiles")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      profileRow = data;
      profileId = data?.id || null;
    }

    if (!profileRow || !profileId) {
      return NextResponse.json(
        { error: "Complete the skin quiz first" },
        { status: 400 }
      );
    }

    const vector = buildSkinEmbedding({
      skin_type: String(profileRow.skin_type || ""),
      concerns: Array.isArray(profileRow.concerns)
        ? profileRow.concerns.map(String)
        : [],
      skin_tone: String(profileRow.skin_tone || ""),
      age: Number(profileRow.age) || 25,
      climate: String(profileRow.climate || ""),
      budget: String(profileRow.budget || ""),
    });

    const admin = getSupabaseAdmin();
    const { error } = await admin
      .from("skin_profiles")
      .update({ embedding: embeddingToPgVector(vector) })
      .eq("id", profileId);

    if (error) {
      // Fallback: some setups reject vector cast via JS client — try RPC-less raw
      console.error("[twins embed]", error);
      return NextResponse.json(
        {
          error:
            "Could not store embedding. Enable pgvector and apply migration 011_seven_features.sql.",
          details: error.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      skin_profile_id: profileId,
      dimensions: vector.length,
    });
  } catch (error) {
    console.error("[/api/twins/generate-embedding]", error);
    return NextResponse.json({ error: "Failed to generate embedding" }, { status: 500 });
  }
}
