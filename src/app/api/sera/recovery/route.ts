export const dynamic = "force-dynamic";
export const maxDuration = 120;

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";
import { generateAfterDarkRecovery } from "@/lib/sera";
import { getUserSeraContext } from "@/lib/persona-context";

const bodySchema = z.object({
  confessionType: z.string().trim().min(1).max(300),
  skinProfile: z.unknown().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "confessionType required" }, { status: 400 });
    }

    let skinProfile = parsed.data.skinProfile;
    if (!skinProfile) {
      const { data } = await supabase
        .from("skin_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      skinProfile = data;
    }

    const context = await getUserSeraContext(user.id, true);
    const plan = await generateAfterDarkRecovery(
      parsed.data.confessionType,
      skinProfile,
      context
    );

    const { data: session, error } = await supabase
      .from("dark_sessions")
      .insert({
        user_id: user.id,
        confession_type: parsed.data.confessionType,
        recovery_plan: plan,
        morning_followup_sent: false,
      })
      .select("*")
      .single();

    if (error) {
      console.warn("[recovery] save:", error.message);
    }

    return NextResponse.json({
      recovery: plan,
      session,
      morning_followup:
        "Good morning 🌿 Sera checked in on you. Here's your recovery routine for today.",
    });
  } catch (err) {
    console.error("[/api/sera/recovery]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Recovery failed" },
      { status: 500 }
    );
  }
}
