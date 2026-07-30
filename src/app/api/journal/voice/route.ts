export const dynamic = "force-dynamic";
export const maxDuration = 300;

import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import {
  analyzeVoiceDiaryInsight,
  transcribeWithWhisper,
} from "@/lib/sera";
import { getUserSeraContext } from "@/lib/persona-context";
import { isAfterDark } from "@/lib/after-dark";

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const form = await req.formData();
    const audio = form.get("audio");
    const stressRaw = form.get("stress_score");
    const featuresRaw = form.get("audio_features");
    const clientTranscript = form.get("transcription");

    if (!(audio instanceof Blob)) {
      return NextResponse.json({ error: "audio blob required" }, { status: 400 });
    }

    const stressScore = Math.min(
      100,
      Math.max(0, Number(stressRaw) || 50)
    );
    let audioFeatures: Record<string, unknown> = {};
    try {
      audioFeatures = JSON.parse(String(featuresRaw || "{}"));
    } catch {
      audioFeatures = {};
    }

    const bytes = new Uint8Array(await audio.arrayBuffer());
    let transcription =
      typeof clientTranscript === "string" ? clientTranscript.trim() : "";
    if (!transcription) {
      transcription = await transcribeWithWhisper(bytes, audio.type || "audio/webm");
    }

    const context = await getUserSeraContext(user.id, isAfterDark());
    const insight = await analyzeVoiceDiaryInsight(
      transcription,
      stressScore,
      context
    );

    const { data: row, error } = await supabase
      .from("voice_diary")
      .insert({
        user_id: user.id,
        transcription,
        stress_score: stressScore,
        emotion_valence: insight.emotion_valence || null,
        audio_features: audioFeatures,
        sera_insight: insight.compassionate_response,
        next_day_skin_rating: insight.next_day_skin_rating ?? null,
      })
      .select("*")
      .single();

    if (error) {
      console.error("[voice] insert:", error);
      return NextResponse.json(
        { error: "Failed to save voice diary. Apply migration 012." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      entry: row,
      insight,
      // Client should speak this via browser Speech Synthesis (free)
      speak_text: insight.compassionate_response,
      tts: "browser",
    });
  } catch (err) {
    console.error("[/api/journal/voice]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Voice diary failed" },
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

    const since = new Date();
    since.setDate(since.getDate() - 30);

    const { data, error } = await supabase
      .from("voice_diary")
      .select("*")
      .eq("user_id", user.id)
      .gte("recorded_at", since.toISOString())
      .order("recorded_at", { ascending: true });

    if (error) {
      return NextResponse.json({ entries: [], pattern: null });
    }

    const entries = data || [];
    const latest = entries[entries.length - 1];
    const risk =
      (latest as { sera_insight?: string } | undefined) &&
      entries.length
        ? await deriveRisk(entries)
        : { risk: "MEDIUM" as const, pattern: "Your skin reacts to stress with 48hr delay" };

    return NextResponse.json({
      entries,
      stress_trend: entries.map((e) => ({
        date: e.recorded_at,
        stress: e.stress_score,
      })),
      breakout_risk_tomorrow: risk.risk,
      pattern: risk.pattern,
    });
  } catch (err) {
    console.error("[/api/journal/voice GET]", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

function deriveRisk(entries: Array<{ stress_score: number | null }>) {
  const avg =
    entries.reduce((a, e) => a + (e.stress_score || 0), 0) /
    Math.max(entries.length, 1);
  const risk = avg >= 70 ? "HIGH" : avg >= 40 ? "MEDIUM" : "LOW";
  return {
    risk: risk as "HIGH" | "MEDIUM" | "LOW",
    pattern: "Your skin reacts to stress with 48hr delay",
  };
}
