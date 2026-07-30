export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  dermatologist_id: z.string().min(1),
  dermatologist_name: z.string().optional(),
  preferred_slot: z.string().min(1).max(120),
  concern: z.string().min(3).max(500),
  notes: z.string().max(2000).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("is_pro")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile?.is_pro) {
      return NextResponse.json(
        { success: false, error: "Glow Pro required for consultation booking" },
        { status: 403 }
      );
    }

    const body = schema.parse(await req.json());

    const { data, error } = await supabase
      .from("consultation_requests")
      .insert({
        user_id: user.id,
        dermatologist_id: body.dermatologist_id,
        dermatologist_name: body.dermatologist_name,
        preferred_slot: body.preferred_slot,
        concern: body.concern,
        notes: body.notes || null,
        status: "pending",
      })
      .select("*")
      .single();

    if (error) {
      console.error("[book] insert error:", error);
      return NextResponse.json(
        {
          success: false,
          error:
            "Could not save booking request. Apply supabase migration 006_feature_completions.sql.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      request: data,
      message: "Request submitted — our team will confirm your slot by email.",
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Invalid booking details", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[/api/dermatologists/book]", error);
    return NextResponse.json({ success: false, error: "Booking failed" }, { status: 500 });
  }
}
