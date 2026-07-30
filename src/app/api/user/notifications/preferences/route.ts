export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";

export async function GET(_request: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();

    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data: preferences, error } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error && error.code !== "PGRST116") {
      throw error;
    }

    return NextResponse.json({
      success: true,
      preferences: preferences || null,
    });
  } catch (error) {
    console.error("Error fetching notification preferences:", error);
    return NextResponse.json({ error: "Failed to fetch preferences" }, { status: 500 });
  }
}

function prefsPayload(userId: string, body: Record<string, unknown>) {
  return {
    user_id: userId,
    am_reminder_enabled: body.am_reminder_enabled ?? true,
    am_reminder_time: body.am_reminder_time || "08:00",
    pm_reminder_enabled: body.pm_reminder_enabled ?? true,
    pm_reminder_time: body.pm_reminder_time || "20:00",
    timezone: body.timezone || "Asia/Kolkata",
    weekly_reports_enabled: body.weekly_reports_enabled ?? true,
    weekly_report_day: body.weekly_report_day || "Sunday",
    weekly_report_time: body.weekly_report_time || "18:00",
    pro_reminders_enabled: body.pro_reminders_enabled ?? true,
    community_notifications_enabled: body.community_notifications_enabled ?? true,
    email_notifications_enabled: body.email_notifications_enabled ?? true,
    updated_at: new Date().toISOString(),
  };
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await request.json();
    const { data: preferences, error } = await supabase
      .from("notification_preferences")
      .upsert(prefsPayload(user.id, body), { onConflict: "user_id" })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, preferences });
  } catch (error) {
    console.error("Error creating notification preferences:", error);
    return NextResponse.json(
      {
        error:
          "Failed to save preferences. Apply supabase migration 008_notifications_derm_directory.sql.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await request.json();
    const { data: preferences, error } = await supabase
      .from("notification_preferences")
      .upsert(prefsPayload(user.id, body), { onConflict: "user_id" })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, preferences });
  } catch (error) {
    console.error("Error updating notification preferences:", error);
    return NextResponse.json({ error: "Failed to update preferences" }, { status: 500 });
  }
}
