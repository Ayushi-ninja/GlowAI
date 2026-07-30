export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";

const upsertSchema = z.object({
  log_date: z.string().optional(),
  skin_rating: z.number().int().min(1).max(5).optional(),
  skin_feeling: z.string().max(40).optional(),
  sleep_hours: z.number().min(0).max(24).optional(),
  stress_level: z.number().int().min(1).max(5).optional(),
  water_glasses: z.number().int().min(0).max(30).optional(),
  diet_notes: z.string().max(500).optional(),
  period_day: z.number().int().min(1).max(40).nullable().optional(),
  completed_am: z.boolean().optional(),
  completed_pm: z.boolean().optional(),
  notes: z.string().max(2000).optional(),
});

export async function GET() {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const since = new Date();
    since.setDate(since.getDate() - 90);

    const { data, error } = await supabase
      .from("skin_journal")
      .select("*")
      .eq("user_id", user.id)
      .gte("log_date", since.toISOString().slice(0, 10))
      .order("log_date", { ascending: false });

    if (error) {
      return NextResponse.json(
        {
          error: "Could not load journal. Apply migration 011_seven_features.sql.",
          details: error.message,
        },
        { status: 500 }
      );
    }

    const today = new Date().toISOString().slice(0, 10);
    const todayEntry = (data || []).find((e) => e.log_date === today) || null;

    // Streak: consecutive days with a log ending today or yesterday
    let streak = 0;
    const dates = new Set((data || []).map((e) => e.log_date));
    const cursor = new Date();
    for (let i = 0; i < 365; i++) {
      const key = cursor.toISOString().slice(0, 10);
      if (dates.has(key)) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else if (i === 0) {
        cursor.setDate(cursor.getDate() - 1);
      } else break;
    }

    return NextResponse.json({
      success: true,
      entries: data || [],
      todayEntry,
      streak,
    });
  } catch (error) {
    console.error("[/api/journal GET]", error);
    return NextResponse.json({ error: "Failed to fetch journal" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = upsertSchema.parse(await req.json());
    const log_date = body.log_date || new Date().toISOString().slice(0, 10);

    const row = {
      user_id: user.id,
      log_date,
      skin_rating: body.skin_rating ?? null,
      skin_feeling: body.skin_feeling ?? null,
      sleep_hours: body.sleep_hours ?? null,
      stress_level: body.stress_level ?? null,
      water_glasses: body.water_glasses ?? null,
      diet_notes: body.diet_notes ?? null,
      period_day: body.period_day ?? null,
      completed_am: body.completed_am ?? false,
      completed_pm: body.completed_pm ?? false,
      notes: body.notes ?? null,
    };

    const { data, error } = await supabase
      .from("skin_journal")
      .upsert(row, { onConflict: "user_id,log_date" })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Could not save journal entry", details: error.message },
        { status: 500 }
      );
    }

    // Mirror rating into skin_events for timeline
    if (typeof body.skin_rating === "number") {
      await supabase.from("skin_events").insert({
        user_id: user.id,
        event_date: log_date,
        event_type: "user_note",
        skin_rating: body.skin_rating,
        event_data: {
          source: "journal",
          skin_feeling: body.skin_feeling,
        },
      });
    }

    return NextResponse.json({ success: true, entry: data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid entry", details: error.flatten() }, { status: 400 });
    }
    console.error("[/api/journal POST]", error);
    return NextResponse.json({ error: "Failed to save journal" }, { status: 500 });
  }
}
