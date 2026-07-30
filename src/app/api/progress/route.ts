import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeProgress } from "@/lib/sera";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const progressBodySchema = z.object({
  weekNumber: z.number().min(1),
  userNotes: z.string().optional(),
  photoUrls: z.array(z.string()).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;

    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const json = await req.json();
    const parseResult = progressBodySchema.safeParse(json);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: "Invalid request", details: parseResult.error.flatten() },
        { status: 400 }
      );
    }
    const { weekNumber, userNotes, photoUrls } = parseResult.data;

    const { data: routineData } = await supabase
      .from("routines")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    const report = await analyzeProgress(weekNumber, userNotes || "", routineData || {});

    if (photoUrls && photoUrls.length > 0) {
      await supabase.from("skin_photos").insert({
        user_id: user.id,
        photo_url: photoUrls[0],
        thumbnail_url: photoUrls[1] || null,
        week_number: weekNumber,
        user_notes: userNotes,
        analysis_result: report,
      });
    }

    return NextResponse.json({ success: true, report });
  } catch (err) {
    console.error("[/api/progress]", err);
    return NextResponse.json(
      { success: false, error: "Sera is thinking — please try again in a moment." },
      { status: 500 }
    );
  }
}
