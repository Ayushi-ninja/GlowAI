export const dynamic = "force-dynamic";
export const maxDuration = 300;

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";
import { getTodayWeather } from "@/lib/weather";
import { adaptRoutineForWeather } from "@/lib/sera";

const schema = z.object({
  routineId: z.string().optional(),
  city: z.string().min(1).max(80).default("Delhi"),
});

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = schema.parse(await req.json());
    const weather = await getTodayWeather(body.city);

    let routineQuery = supabase
      .from("routines")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1);

    if (body.routineId) {
      routineQuery = supabase
        .from("routines")
        .select("*")
        .eq("user_id", user.id)
        .eq("id", body.routineId)
        .limit(1);
    }

    const { data: routines, error } = await routineQuery;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const routine = routines?.[0];
    if (!routine) {
      return NextResponse.json(
        { error: "No routine found — take the skin quiz first" },
        { status: 404 }
      );
    }

    const adaptation = await adaptRoutineForWeather(
      {
        am: routine.am_routine || routine.am_steps,
        pm: routine.pm_routine || routine.pm_steps,
        summary: routine.skin_summary,
      },
      weather as unknown as Record<string, unknown>
    );

    return NextResponse.json({
      success: true,
      weather,
      routineId: routine.id,
      adaptation,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid request", details: error.flatten() }, { status: 400 });
    }
    console.error("[/api/routine/adaptive]", error);
    return NextResponse.json(
      { error: "Adaptive routine failed. Is Sera running?" },
      { status: 500 }
    );
  }
}
