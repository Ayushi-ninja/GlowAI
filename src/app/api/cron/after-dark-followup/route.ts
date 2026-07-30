export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { EmailService } from "@/lib/notifications/email-service";

/**
 * Morning follow-up for After Dark sessions (run ~8am).
 */
export async function GET(req: NextRequest) {
  try {
    const expected = process.env.CRON_SECRET;
    const auth = req.headers.get("authorization");
    const urlSecret = new URL(req.url).searchParams.get("secret");
    const token = auth?.startsWith("Bearer ") ? auth.slice(7) : urlSecret;
    if (expected && token !== expected) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = getSupabaseAdmin();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const day = yesterday.toISOString().slice(0, 10);

    const { data: sessions } = await admin
      .from("dark_sessions")
      .select("*")
      .eq("morning_followup_sent", false)
      .gte("session_date", day)
      .limit(40);

    let sent = 0;
    for (const s of sessions || []) {
      const { data: profile } = await admin
        .from("profiles")
        .select("full_name, email")
        .eq("id", s.user_id)
        .maybeSingle();
      const email =
        profile?.email ||
        (await admin.auth.admin.getUserById(s.user_id)).data.user?.email;
      if (!email) continue;

      const plan = (s.recovery_plan || {}) as {
        morning_protocol?: string[];
        reassurance_message?: string;
      };
      await EmailService.sendGlowOracle({
        userName: profile?.full_name || "there",
        userEmail: email,
        oracleText:
          "Good morning 🌿 Sera checked in on you. Here's your recovery routine for today.",
        mantra: plan.reassurance_message || "Gentle steps today.",
        tip: (plan.morning_protocol || []).join(" · ") || "Cleanse, hydrate, SPF.",
      });
      await admin
        .from("dark_sessions")
        .update({ morning_followup_sent: true })
        .eq("id", s.id);
      sent++;
    }

    return NextResponse.json({ ok: true, sent });
  } catch (err) {
    console.error("[after-dark-followup]", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  return GET(req);
}
