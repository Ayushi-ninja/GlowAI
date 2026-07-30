export const dynamic = "force-dynamic";
export const maxDuration = 300;

import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { predictSkinTrajectory } from "@/lib/sera";

export async function POST() {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const since = new Date();
    since.setDate(since.getDate() - 30);

    const { data: events } = await supabase
      .from("skin_events")
      .select("*")
      .eq("user_id", user.id)
      .gte("event_date", since.toISOString().slice(0, 10))
      .order("event_date", { ascending: true });

    const { data: journal } = await supabase
      .from("skin_journal")
      .select("*")
      .eq("user_id", user.id)
      .gte("log_date", since.toISOString().slice(0, 10))
      .order("log_date", { ascending: true });

    const { data: shelf } = await supabase
      .from("user_shelf")
      .select("product_name, brand, category, is_active")
      .eq("user_id", user.id)
      .eq("is_active", true);

    const prediction = await predictSkinTrajectory({
      events: events || [],
      journal: journal || [],
      products: shelf || [],
    });

    return NextResponse.json({ success: true, prediction });
  } catch (error) {
    console.error("[/api/timeline/predict]", error);
    return NextResponse.json(
      { error: "Prediction failed. Is Sera/Ollama running?" },
      { status: 500 }
    );
  }
}
