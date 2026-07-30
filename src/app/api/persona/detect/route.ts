export const dynamic = "force-dynamic";
export const maxDuration = 180;

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";
import { detectSkinPersona } from "@/lib/sera";
import { PERSONA_ADDONS } from "@/lib/sera/persona-addons";

const bodySchema = z.object({
  quizAnswers: z.unknown().optional(),
  journalPatterns: z.unknown().optional(),
  appUsagePatterns: z.unknown().optional(),
  shelfSize: z.number().optional(),
  quizCompletionTimeSec: z.number().optional(),
  productsOwned: z.number().optional(),
  journalEntries: z.number().optional(),
  routineStepsPreferred: z.string().optional(),
  budgetSensitivity: z.string().optional(),
  seraTopics: z.array(z.string()).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
    const body = parsed.success ? parsed.data : {};

    // Enrich from DB when client omits signals
    const [{ count: journalCount }, { count: shelfCount }, { data: profile }] =
      await Promise.all([
        supabase
          .from("skin_journal")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id),
        supabase
          .from("user_shelf")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id),
        supabase
          .from("profiles")
          .select("persona, persona_detected_at")
          .eq("id", user.id)
          .maybeSingle(),
      ]);

    if (profile?.persona_detected_at) {
      const detected = new Date(profile.persona_detected_at).getTime();
      const days = (Date.now() - detected) / (1000 * 60 * 60 * 24);
      if (days < 30 && profile.persona) {
        return NextResponse.json({
          persona: profile.persona,
          retake_available_in_days: Math.ceil(30 - days),
          communication_style_instructions:
            PERSONA_ADDONS[profile.persona] || "",
          cached: true,
        });
      }
    }

    const signals = {
      "Quiz completion time": body.quizCompletionTimeSec ?? "unknown",
      "Products currently owned": body.productsOwned ?? shelfCount ?? body.shelfSize ?? 0,
      "Journal entries completed": body.journalEntries ?? journalCount ?? 0,
      "Routine steps preferred": body.routineStepsPreferred ?? "unknown",
      "Budget sensitivity": body.budgetSensitivity ?? "unknown",
      "Questions asked Sera": body.seraTopics ?? [],
      quizAnswers: body.quizAnswers,
      journalPatterns: body.journalPatterns,
      appUsagePatterns: body.appUsagePatterns,
    };

    const result = await detectSkinPersona(signals);
    const persona = String(result.persona || "minimalist").toLowerCase();
    const valid = Object.keys(PERSONA_ADDONS);
    const finalPersona = valid.includes(persona) ? persona : "minimalist";

    await supabase
      .from("profiles")
      .update({
        persona: finalPersona,
        persona_detected_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    return NextResponse.json({
      ...result,
      persona: finalPersona,
      communication_style_instructions:
        result.communication_style_instructions || PERSONA_ADDONS[finalPersona],
      cached: false,
    });
  } catch (err) {
    console.error("[/api/persona/detect]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Persona detect failed" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data } = await supabase
      .from("profiles")
      .select("persona, persona_detected_at")
      .eq("id", user.id)
      .maybeSingle();

    return NextResponse.json({
      persona: data?.persona || null,
      persona_detected_at: data?.persona_detected_at || null,
      style: data?.persona ? PERSONA_ADDONS[data.persona] : null,
    });
  } catch {
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
