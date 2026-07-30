export const dynamic = "force-dynamic";
import { z } from "zod";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const skinProfileSchema = z.object({
  skin_type: z.string().optional(),
  concerns: z.array(z.string()).optional(),
  skin_tone: z.string().optional(),
  age: z.number().optional(),
  climate: z.string().optional(),
  budget: z.string().optional(),
  allergies: z.array(z.string()).optional(),
  current_products: z.array(z.string()).optional(),
  routine_time: z.string().optional(),
  new_to_skincare: z.boolean().optional(),
});

const routineSchema = z
  .object({
    skin_summary: z.string().optional(),
    am_steps: z.array(z.unknown()).optional(),
    pm_steps: z.array(z.unknown()).optional(),
    am_routine: z.array(z.unknown()).optional(),
    pm_routine: z.array(z.unknown()).optional(),
    weekly_treatments: z.array(z.unknown()).optional(),
    ingredient_warnings: z.unknown().optional(),
    pro_tips: z.array(z.string()).optional(),
  })
  .transform((v) => ({
    skin_summary: v.skin_summary ?? "",
    am_steps: v.am_steps ?? v.am_routine ?? [],
    pm_steps: v.pm_steps ?? v.pm_routine ?? [],
    weekly_treatments: v.weekly_treatments ?? [],
    ingredient_warnings: v.ingredient_warnings ?? [],
    pro_tips: v.pro_tips ?? [],
  }));

const claimSchema = z.object({
  anonymousSessionId: z.string().uuid().optional(),
  skinProfile: skinProfileSchema.default({}),
  routine: z.unknown(),
});

export async function POST(req: Request) {
  try {
    const supabase = createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const json = await req.json();
    const body = claimSchema.parse(json);
    const routine = routineSchema.parse(body.routine);

    // Ensure app user row exists (FK target for routines / skin_profiles)
    await supabase.from("users").upsert(
      {
        id: user.id,
        email: user.email ?? null,
        name: user.user_metadata?.full_name ?? user.user_metadata?.name ?? null,
        avatar_url: user.user_metadata?.avatar_url ?? null,
      },
      { onConflict: "id" }
    );

    // Also upsert profiles table if that schema is in use
    await supabase.from("profiles").upsert(
      {
        id: user.id,
        full_name: user.user_metadata?.full_name ?? user.user_metadata?.name ?? null,
        avatar_url: user.user_metadata?.avatar_url ?? null,
      },
      { onConflict: "id" }
    );

    // Skin profile — only columns present on glowai_core + optional extras
    const coreProfile = {
      user_id: user.id,
      skin_type: body.skinProfile.skin_type || null,
      concerns: body.skinProfile.concerns ?? [],
      skin_tone: body.skinProfile.skin_tone || null,
      age: body.skinProfile.age ?? null,
      climate: body.skinProfile.climate || null,
      budget: body.skinProfile.budget || null,
      allergies: body.skinProfile.allergies ?? [],
      updated_at: new Date().toISOString(),
    };

    const { error: profileError } = await supabase
      .from("skin_profiles")
      .upsert(coreProfile, { onConflict: "user_id" });

    if (profileError) {
      const { error: insertProfileError } = await supabase
        .from("skin_profiles")
        .insert(coreProfile);
      if (insertProfileError) {
        console.error("[/api/routine/claim] skin_profiles:", insertProfileError);
      }
    }

    // Prefer glowai_core columns (am_steps / generated_at)
    const coreRow = {
      user_id: user.id,
      skin_summary: routine.skin_summary,
      am_steps: routine.am_steps,
      pm_steps: routine.pm_steps,
      weekly_treatments: routine.weekly_treatments,
      ingredient_warnings: routine.ingredient_warnings,
      pro_tips: routine.pro_tips,
    };

    let { data: saved, error: routineError } = await supabase
      .from("routines")
      .insert(coreRow)
      .select("id")
      .single();

    // Fallback for mvp/initial schema (am_routine / is_active / created_at)
    if (routineError) {
      console.warn(
        "[/api/routine/claim] am_steps insert failed, retrying am_routine:",
        routineError.message
      );

      await supabase
        .from("routines")
        .update({ is_active: false })
        .eq("user_id", user.id);

      const retry = await supabase
        .from("routines")
        .insert({
          user_id: user.id,
          skin_summary: routine.skin_summary,
          am_routine: routine.am_steps,
          pm_routine: routine.pm_steps,
          weekly_treatments: routine.weekly_treatments,
          ingredient_warnings: routine.ingredient_warnings,
          pro_tips: routine.pro_tips,
          is_active: true,
        })
        .select("id")
        .single();

      saved = retry.data;
      routineError = retry.error;
    }

    if (routineError) {
      console.error("[/api/routine/claim] routines:", routineError);
      return NextResponse.json(
        { error: "Could not save routine", details: routineError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      id: saved?.id ?? null,
      anonymousSessionId: body.anonymousSessionId ?? null,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request", details: err.flatten() },
        { status: 400 }
      );
    }
    console.error("[/api/routine/claim]", err);
    return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
  }
}
