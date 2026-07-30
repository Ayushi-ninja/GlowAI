export const dynamic = "force-dynamic";
export const maxDuration = 300;

import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { generateGlowOracle } from "@/lib/sera";
import { getTodayWeather } from "@/lib/weather";
import { EmailService } from "@/lib/notifications/email-service";
import { startOfWeek, format } from "date-fns";

function weekStartDate(d = new Date()) {
  return format(startOfWeek(d, { weekStartsOn: 0 }), "yyyy-MM-dd");
}

async function buildOracleForUser(userId: string) {
  const admin = getSupabaseAdmin();

  const since = new Date();
  since.setDate(since.getDate() - 7);

  const [
    { data: journal },
    { data: scans },
    { data: voice },
    { data: profile },
  ] = await Promise.all([
    admin
      .from("skin_journal")
      .select("*")
      .eq("user_id", userId)
      .gte("created_at", since.toISOString())
      .limit(40),
    admin
      .from("skin_scans")
      .select("*")
      .eq("user_id", userId)
      .gte("created_at", since.toISOString())
      .limit(10),
    admin
      .from("voice_diary")
      .select("stress_score, recorded_at, emotion_valence")
      .eq("user_id", userId)
      .gte("recorded_at", since.toISOString())
      .limit(30),
    admin.from("profiles").select("full_name, email").eq("id", userId).maybeSingle(),
  ]);

  let weather: unknown = null;
  let forecast: unknown = null;
  const city = "Delhi";
  try {
    weather = await getTodayWeather(city);
    const key = process.env.OPENWEATHER_API_KEY;
    if (key) {
      const res = await fetch(
        `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(
          city
        )}&appid=${key}&units=metric`,
        { next: { revalidate: 0 } }
      );
      if (res.ok) forecast = await res.json();
    }
  } catch {
    /* optional */
  }

  const oracle = await generateGlowOracle({
    journal: journal || [],
    skin_scores: scans || [],
    stress_pattern: voice || [],
    weather,
    forecast_next_7: forecast,
  });

  const week_start = weekStartDate();
  const { data: saved, error } = await admin
    .from("glow_oracles")
    .upsert(
      {
        user_id: userId,
        week_start,
        oracle_text: oracle.oracle_text,
        forecast: oracle.forecast,
        warning: oracle.warning,
        celebration: oracle.celebration,
        mantra: oracle.mantra,
        tip: oracle.tip,
      },
      { onConflict: "user_id,week_start" }
    )
    .select("*")
    .single();

  if (error) console.warn("[oracle] upsert:", error.message);

  let emailSent = false;
  const email =
    profile?.email ||
    (await admin.auth.admin.getUserById(userId)).data.user?.email;

  if (email) {
    emailSent = await EmailService.sendGlowOracle({
      userName: profile?.full_name || "there",
      userEmail: email,
      oracleText: oracle.oracle_text,
      mantra: oracle.mantra,
      tip: oracle.tip,
    });
    if (emailSent && saved?.id) {
      await admin
        .from("glow_oracles")
        .update({ email_sent: true })
        .eq("id", saved.id);
    }
  }

  return { oracle, saved, emailSent, week_start };
}

/** GET — current user's oracle, or cron for all users (?cron=1). */
export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const isCron = url.searchParams.get("cron") === "1";

    if (isCron) {
      const expected = process.env.CRON_SECRET;
      const auth = req.headers.get("authorization");
      const urlSecret = url.searchParams.get("secret");
      const token = auth?.startsWith("Bearer ") ? auth.slice(7) : urlSecret;
      if (expected && token !== expected) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const admin = getSupabaseAdmin();
      const { data: users } = await admin
        .from("profiles")
        .select("id")
        .limit(50);

      const results = [];
      for (const u of users || []) {
        try {
          results.push(await buildOracleForUser(u.id));
        } catch (e) {
          console.error("[oracle cron] user", u.id, e);
        }
      }
      return NextResponse.json({ ok: true, count: results.length });
    }

    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const week_start = weekStartDate();
    const { data } = await supabase
      .from("glow_oracles")
      .select("*")
      .eq("user_id", user.id)
      .eq("week_start", week_start)
      .maybeSingle();

    if (data) {
      return NextResponse.json({ oracle: data, week_start });
    }

    // Generate on demand if missing
    const built = await buildOracleForUser(user.id);
    return NextResponse.json({
      oracle: built.saved || built.oracle,
      week_start,
      generated: true,
    });
  } catch (err) {
    console.error("[/api/oracle]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Oracle failed" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return GET(req);
}
