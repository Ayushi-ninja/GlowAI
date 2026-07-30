export const dynamic = "force-dynamic";
export const maxDuration = 180;

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";
import { generateSkinClockSchedule } from "@/lib/sera";

const bodySchema = z.object({
  routine: z.unknown().optional(),
  wakeTime: z.string().default("07:00"),
  sleepTime: z.string().default("23:00"),
  workSchedule: z.string().optional(),
  skinType: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }

    let routine = parsed.data.routine;
    if (!routine) {
      const { data } = await supabase
        .from("routines")
        .select("*")
        .eq("user_id", user.id)
        .order("generated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      routine = data;
    }

    const result = await generateSkinClockSchedule({
      routine,
      wakeTime: parsed.data.wakeTime,
      sleepTime: parsed.data.sleepTime,
      workSchedule: parsed.data.workSchedule,
      skinType: parsed.data.skinType,
    });

    const { data: saved, error } = await supabase
      .from("skin_schedule")
      .insert({
        user_id: user.id,
        wake_time: parsed.data.wakeTime,
        sleep_time: parsed.data.sleepTime,
        schedule: result.optimal_schedule || [],
        biological_events: result.biological_events || [],
      })
      .select("*")
      .single();

    if (error) {
      console.warn("[clock] save:", error.message);
    }

    return NextResponse.json({
      optimal_schedule: result.optimal_schedule || [],
      biological_events: result.biological_events || [],
      saved: saved || null,
    });
  } catch (err) {
    console.error("[/api/clock]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Clock failed" },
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
      .from("skin_schedule")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    return NextResponse.json({
      optimal_schedule: data?.schedule || [],
      biological_events: data?.biological_events || [],
      wake_time: data?.wake_time,
      sleep_time: data?.sleep_time,
    });
  } catch (err) {
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
