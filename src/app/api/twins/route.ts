export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { buildSkinEmbedding, embeddingToPgVector } from "@/lib/twins/embedding";

export async function GET() {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data: mine } = await supabase
      .from("skin_profiles")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!mine) {
      return NextResponse.json(
        { error: "Complete the skin quiz to find twins", twins: [] },
        { status: 400 }
      );
    }

    let embedding = mine.embedding as string | number[] | null;
    if (!embedding) {
      const vector = buildSkinEmbedding({
        skin_type: mine.skin_type,
        concerns: mine.concerns,
        skin_tone: mine.skin_tone,
        age: mine.age,
        climate: mine.climate,
        budget: mine.budget,
      });
      const asPg = embeddingToPgVector(vector);
      const admin = getSupabaseAdmin();
      await admin.from("skin_profiles").update({ embedding: asPg }).eq("id", mine.id);
      embedding = asPg;
    }

    const admin = getSupabaseAdmin();
    // pgvector cosine distance operator
    const { data: matches, error } = await admin.rpc("match_skin_twins", {
      query_embedding: embedding,
      match_user_id: user.id,
      match_count: 5,
    });

    if (error) {
      // Fallback without RPC: fetch candidates and rank in JS
      console.warn("[twins] RPC missing, using JS fallback:", error.message);
      const { data: candidates } = await admin
        .from("skin_profiles")
        .select("id, user_id, skin_type, concerns, skin_tone, climate, budget, age, embedding")
        .neq("user_id", user.id)
        .not("embedding", "is", null)
        .limit(40);

      const myVec = parseEmbedding(embedding);
      const ranked = (candidates || [])
        .map((c) => {
          const sim = cosineSimilarity(myVec, parseEmbedding(c.embedding));
          return { ...c, similarity: sim };
        })
        .filter((c) => c.similarity > 0)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 5);

      const twins = await enrichTwins(admin, ranked);
      return NextResponse.json({ success: true, twins, source: "js_fallback" });
    }

    const twins = await enrichTwins(admin, matches || []);
    return NextResponse.json({ success: true, twins, source: "pgvector" });
  } catch (error) {
    console.error("[/api/twins GET]", error);
    return NextResponse.json({ error: "Failed to find twins" }, { status: 500 });
  }
}

function parseEmbedding(raw: unknown): number[] {
  if (Array.isArray(raw)) return raw.map(Number);
  if (typeof raw === "string") {
    const inner = raw.replace(/^\[/, "").replace(/\]$/, "");
    return inner.split(",").map((x) => Number(x.trim())).filter((n) => !Number.isNaN(n));
  }
  return [];
}

function cosineSimilarity(a: number[], b: number[]) {
  const n = Math.min(a.length, b.length);
  if (!n) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

async function enrichTwins(
  admin: ReturnType<typeof getSupabaseAdmin>,
  rows: Array<Record<string, unknown>>
) {
  const letters = "ABCDEFGH";
  const twins = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const userId = String(row.user_id);
    const { data: routines } = await admin
      .from("routines")
      .select("id, am_routine, pm_routine, skin_summary, pro_tips")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1);

    const routine = routines?.[0];
    const am = Array.isArray(routine?.am_routine) ? routine.am_routine : [];
    const pm = Array.isArray(routine?.pm_routine) ? routine.pm_routine : [];
    const tipProducts = [...am, ...pm]
      .slice(0, 3)
      .map((s: any) => s?.primary_product?.name || s?.product || s?.category)
      .filter(Boolean);

    twins.push({
      twin_id: row.id,
      label: `Twin ${letters[i] || i + 1}`,
      similarity: Math.round(Number(row.similarity || 0) * 100),
      skinType: row.skin_type,
      concerns: row.concerns || [],
      routine_steps_count: am.length + pm.length,
      top_products: tipProducts,
      success_story:
        (routine?.skin_summary as string)?.slice(0, 160) ||
        "Similar concerns — their routine may transfer well.",
    });
  }

  return twins;
}
