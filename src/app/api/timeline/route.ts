export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";
import { getTodayWeather } from "@/lib/weather";

const postSchema = z.object({
  event_type: z.string().min(2).max(40),
  event_date: z.string().optional(),
  event_data: z.record(z.unknown()).optional(),
  skin_rating: z.number().int().min(1).max(5).optional(),
  weather_data: z.record(z.unknown()).optional(),
  aqi_data: z.record(z.unknown()).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const city =
      new URL(req.url).searchParams.get("city") ||
      user.user_metadata?.city ||
      "Delhi";

    const { data: events, error } = await supabase
      .from("skin_events")
      .select("*")
      .eq("user_id", user.id)
      .order("event_date", { ascending: true })
      .limit(180);

    if (error) {
      return NextResponse.json(
        {
          error: "Could not load timeline. Apply migration 011_seven_features.sql.",
          details: error.message,
        },
        { status: 500 }
      );
    }

    const { data: photos } = await supabase
      .from("skin_photos")
      .select("id, photo_url, captured_at, analysis_result")
      .eq("user_id", user.id)
      .order("captured_at", { ascending: false })
      .limit(60);

    let weather = null;
    try {
      weather = await getTodayWeather(String(city));
      // Auto-log daily weather if missing today
      const today = new Date().toISOString().slice(0, 10);
      const hasWeatherToday = (events || []).some(
        (e) =>
          e.event_date === today &&
          (e.event_type === "weather_spike" || e.event_type === "pollution_spike")
      );
      if (!hasWeatherToday && weather.aqi >= 4) {
        await supabase.from("skin_events").insert({
          user_id: user.id,
          event_date: today,
          event_type: weather.aqi >= 4 ? "pollution_spike" : "weather_spike",
          event_data: { auto: true },
          weather_data: weather,
          aqi_data: { aqi: weather.aqi },
        });
      }
    } catch (e) {
      console.warn("[timeline] weather:", e);
    }

    const ratings = (events || [])
      .filter((e) => typeof e.skin_rating === "number")
      .map((e) => ({ date: e.event_date, rating: e.skin_rating }));

    const weatherCorrelations = {
      high_aqi_days: (events || []).filter(
        (e) => Number((e.aqi_data as { aqi?: number } | null)?.aqi) >= 4
      ).length,
      avg_rating:
        ratings.length > 0
          ? ratings.reduce((s, r) => s + (r.rating || 0), 0) / ratings.length
          : null,
      today: weather,
    };

    return NextResponse.json({
      success: true,
      events: events || [],
      photos: photos || [],
      weatherCorrelations,
    });
  } catch (error) {
    console.error("[/api/timeline GET]", error);
    return NextResponse.json({ error: "Failed to fetch timeline" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = postSchema.parse(await req.json());
    const { data, error } = await supabase
      .from("skin_events")
      .insert({
        user_id: user.id,
        event_type: body.event_type,
        event_date: body.event_date || new Date().toISOString().slice(0, 10),
        event_data: body.event_data || {},
        weather_data: body.weather_data || {},
        aqi_data: body.aqi_data || {},
        skin_rating: body.skin_rating ?? null,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Could not save event", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, event: data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid event", details: error.flatten() }, { status: 400 });
    }
    console.error("[/api/timeline POST]", error);
    return NextResponse.json({ error: "Failed to save event" }, { status: 500 });
  }
}
