export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { EmailService } from "@/lib/notifications/email-service";

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await request.json();
    const { type } = body as { type?: string };

    if (!type || !["AM", "PM"].includes(type)) {
      return NextResponse.json({ error: "Invalid reminder type" }, { status: 400 });
    }

    const { data: preferences } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    const { data: routine } = await supabase
      .from("routines")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // Support both am_steps / am_routine schemas
    const routineData =
      type === "AM"
        ? routine?.am_steps || routine?.am_routine || []
        : routine?.pm_steps || routine?.pm_routine || [];

    const steps = Array.isArray(routineData)
      ? routineData.map((step: Record<string, unknown>) => ({
          step_name: String(step.step_name || step.name || step.step || "Step"),
          instructions: String(step.instructions || step.detail || step.description || ""),
          product: step.product as { name: string; brand: string } | undefined,
        }))
      : [
          {
            step_name: "Gentle cleanse",
            instructions: "Cleanse with lukewarm water for 60 seconds.",
          },
          {
            step_name: type === "AM" ? "SPF" : "Moisturize",
            instructions:
              type === "AM"
                ? "Apply a broad-spectrum SPF 50 as your last morning step."
                : "Seal in hydration with your night moisturizer.",
          },
        ];

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();

    const result = await EmailService.sendRoutineReminderDetailed({
      userName: profile?.full_name || user.email?.split("@")[0] || "User",
      userEmail: user.email || "",
      routineType: type as "AM" | "PM",
      routine: { steps },
      preferences: {
        reminderTime:
          (type === "AM"
            ? preferences?.am_reminder_time
            : preferences?.pm_reminder_time) || "08:00",
        timezone: preferences?.timezone || "Asia/Kolkata",
      },
    });

    if (!result.success) {
      return NextResponse.json({ error: "Failed to send test reminder" }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      mode: result.mode,
      message:
        result.mode === "resend"
          ? `Test ${type} reminder emailed to ${user.email}`
          : `Test ${type} reminder logged on the server (set RESEND_API_KEY to send real email).`,
    });
  } catch (error) {
    console.error("[/api/user/notifications/test]", error);
    return NextResponse.json({ error: "Failed to send test reminder" }, { status: 500 });
  }
}
