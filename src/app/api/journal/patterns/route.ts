export const dynamic = "force-dynamic";
export const maxDuration = 300;

import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { analyzeJournalPatterns } from "@/lib/sera";

export async function POST() {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const since = new Date();
    since.setDate(since.getDate() - 30);

    const { data: entries, error } = await supabase
      .from("skin_journal")
      .select("*")
      .eq("user_id", user.id)
      .gte("log_date", since.toISOString().slice(0, 10))
      .order("log_date", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!entries || entries.length < 3) {
      return NextResponse.json({
        success: true,
        patterns: null,
        message: "Log at least a few days (ideally 14+) for strong pattern detection.",
        entry_count: entries?.length || 0,
      });
    }

    const patterns = await analyzeJournalPatterns(entries);
    return NextResponse.json({
      success: true,
      patterns,
      entry_count: entries.length,
    });
  } catch (error) {
    console.error("[/api/journal/patterns]", error);
    return NextResponse.json(
      { error: "Pattern analysis failed. Is Sera running?" },
      { status: 500 }
    );
  }
}
