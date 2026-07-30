export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { NotificationScheduler } from "@/lib/notifications/scheduler";

/**
 * Cron entry for routine reminder emails.
 * Secure with CRON_SECRET: Authorization: Bearer <CRON_SECRET>
 * Or ?secret=<CRON_SECRET>
 */
export async function POST(req: NextRequest) {
  try {
    const expected = process.env.CRON_SECRET;
    const auth = req.headers.get("authorization");
    const urlSecret = new URL(req.url).searchParams.get("secret");
    const token = auth?.startsWith("Bearer ") ? auth.slice(7) : urlSecret;

    if (expected && token !== expected) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const reminders = await NotificationScheduler.processDueReminders();
    const weekly = await NotificationScheduler.processWeeklyReports();

    return NextResponse.json({
      success: true,
      reminders,
      weekly,
      at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[/api/cron/notifications]", error);
    return NextResponse.json({ error: "Cron failed" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return POST(req);
}
