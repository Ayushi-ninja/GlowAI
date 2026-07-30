export const dynamic = "force-dynamic";
export const maxDuration = 120;

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";
import { analyzeSkinZoneScores } from "@/lib/sera";
import { getUserSeraContext } from "@/lib/persona-context";
import { isAfterDark } from "@/lib/after-dark";

const bodySchema = z.object({
  zone_scores: z.record(z.number()).or(
    z.object({
      oiliness: z.number(),
      redness: z.number(),
      texture: z.number(),
      hydration: z.number(),
    })
  ),
  save_weekly: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid zone scores" }, { status: 400 });
    }

    const context = await getUserSeraContext(user.id, isAfterDark());
    const result = await analyzeSkinZoneScores(parsed.data.zone_scores, context);

    if (parsed.data.save_weekly) {
      await supabase.from("skin_scans").insert({
        user_id: user.id,
        zone_scores: parsed.data.zone_scores,
        sera_assessment: result.assessment || result.tip,
      });
    }

    return NextResponse.json({
      tip: result.tip,
      assessment: result.assessment,
      focus_zone: result.focus_zone,
    });
  } catch (err) {
    console.error("[/api/skin/analyze]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Analyze failed" },
      { status: 500 }
    );
  }
}
