import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateRoutine } from "@/lib/sera";
import { processRoutineLinks } from "@/lib/affiliate";
import { normalizeRoutineForDisplay } from "@/lib/routine-adapter";
import { getAuthContext } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const routineBodySchema = z.object({
  skinType: z.string(),
  concerns: z.array(z.string()),
  skinTone: z.string(),
  age: z.coerce.number(),
  climate: z.string(),
  budget: z.string(),
  currentProducts: z.array(z.string()).default([]),
  allergies: z.array(z.string()).default([]),
  routineTime: z.string(),
  newToSkincare: z.coerce.boolean().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parseResult = routineBodySchema.safeParse(json);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: "Invalid data", details: parseResult.error.flatten() },
        { status: 400 }
      );
    }
    const skinProfile = parseResult.data;

    const { supabase, user } = await getAuthContext();
    const userId = user?.id;

    const rawRoutine = await generateRoutine(skinProfile);
    const linkedRoutine = processRoutineLinks(rawRoutine);
    const routine = normalizeRoutineForDisplay(linkedRoutine);

    if (userId) {
      const { data: savedProfile, error: profileError } = await supabase
        .from("skin_profiles")
        .insert({
          user_id: userId,
          skin_type: skinProfile.skinType,
          concerns: skinProfile.concerns,
          skin_tone: skinProfile.skinTone,
          age: skinProfile.age,
          climate: skinProfile.climate,
          budget: skinProfile.budget,
          current_products: skinProfile.currentProducts,
          allergies: skinProfile.allergies,
          routine_time: skinProfile.routineTime,
          new_to_skincare: skinProfile.newToSkincare,
        })
        .select()
        .single();
      
      if (!profileError && savedProfile) {
        await supabase.from("routines").insert({
          user_id: userId,
          skin_profile_id: savedProfile.id,
          am_routine: linkedRoutine.am_routine || routine.am_steps || [],
          pm_routine: linkedRoutine.pm_routine || routine.pm_steps || [],
          weekly_treatments: linkedRoutine.weekly_treatments || routine.weekly_treatments || [],
          ingredient_warnings: linkedRoutine.ingredient_warnings || routine.ingredient_warnings || [],
          pro_tips: linkedRoutine.pro_tips || routine.pro_tips || [],
          skin_summary: linkedRoutine.skin_summary || routine.skin_summary,
          estimated_cost_primary: linkedRoutine.estimated_monthly_cost_inr?.primary_picks || 0,
          estimated_cost_budget: linkedRoutine.estimated_monthly_cost_inr?.budget_picks || 0,
        });
      }
    }

    return NextResponse.json({ success: true, routine });
  } catch (err) {
    console.error("[/api/routine]", err);
    return NextResponse.json(
      { success: false, error: "Sera is thinking — please try again in a moment." },
      { status: 500 }
    );
  }
}
