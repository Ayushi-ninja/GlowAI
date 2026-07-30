import { EmailService } from "./email-service";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

interface ReminderSchedule {
  id: string;
  user_id: string;
  type: "AM" | "PM";
  time: string;
  timezone: string;
  enabled: boolean;
  last_sent?: string | null;
}

interface EmailRoutineStep {
  step_name: string;
  instructions: string;
  product?: { name: string; brand: string };
}

interface EmailRoutine {
  steps: EmailRoutineStep[];
}

interface UserRoutineData {
  user_id: string;
  user_email: string;
  user_name: string;
  am_routine: EmailRoutine;
  pm_routine: EmailRoutine;
}

function hourInTimezone(timezone: string): number {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || "Asia/Kolkata",
      hour: "numeric",
      hour12: false,
    }).formatToParts(new Date());
    const hour = parts.find((p) => p.type === "hour")?.value;
    return Number(hour) || new Date().getHours();
  } catch {
    return new Date().getHours();
  }
}

function mapSteps(raw: unknown): EmailRoutineStep[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((step: any) => ({
    step_name: String(step.step_name || step.name || "Step"),
    instructions: String(step.instructions || step.when_to_use || ""),
    product: step.product
      ? {
          name: String(step.product.name || ""),
          brand: String(step.product.brand || ""),
        }
      : step.primary_product
        ? {
            name: String(step.primary_product.name || ""),
            brand: String(step.primary_product.brand || ""),
          }
        : undefined,
  }));
}

export class NotificationScheduler {
  static async processDueReminders(): Promise<{ sent: number; checked: number }> {
    let sent = 0;
    try {
      const dueReminders = await this.getDueReminders();
      for (const reminder of dueReminders) {
        const userData = await this.getUserRoutineData(reminder.user_id);
        if (!userData) continue;

        const routine =
          reminder.type === "AM" ? userData.am_routine : userData.pm_routine;

        if (!routine.steps.length) continue;

        const success = await EmailService.sendRoutineReminder({
          userName: userData.user_name,
          userEmail: userData.user_email,
          routineType: reminder.type,
          routine,
          preferences: {
            reminderTime: reminder.time,
            timezone: reminder.timezone,
          },
        });

        if (success) {
          await this.markReminderAsSent(reminder.user_id, reminder.type);
          sent += 1;
        }
      }
      return { sent, checked: dueReminders.length };
    } catch (error) {
      console.error("Error processing due reminders:", error);
      return { sent, checked: 0 };
    }
  }

  static async getDueReminders(): Promise<ReminderSchedule[]> {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin.from("notification_preferences").select("*");

    if (error) {
      console.warn("[NotificationScheduler] prefs query failed:", error.message);
      return [];
    }

    const due: ReminderSchedule[] = [];
    for (const pref of data || []) {
      if (!pref.email_notifications_enabled) continue;
      const tz = pref.timezone || "Asia/Kolkata";
      const currentHour = hourInTimezone(tz);

      const candidates: Array<{
        type: "AM" | "PM";
        enabled: boolean;
        time: string;
        last: string | null;
      }> = [
        {
          type: "AM",
          enabled: !!pref.am_reminder_enabled,
          time: pref.am_reminder_time || "08:00",
          last: pref.last_am_sent_at,
        },
        {
          type: "PM",
          enabled: !!pref.pm_reminder_enabled,
          time: pref.pm_reminder_time || "20:00",
          last: pref.last_pm_sent_at,
        },
      ];

      for (const c of candidates) {
        if (!c.enabled) continue;
        const scheduledHour = Number(String(c.time).split(":")[0]);
        if (!Number.isFinite(scheduledHour)) continue;
        if (currentHour < scheduledHour || currentHour >= scheduledHour + 1) continue;

        if (c.last) {
          const hoursSince =
            (Date.now() - new Date(c.last).getTime()) / (1000 * 60 * 60);
          if (hoursSince < 20) continue;
        }

        due.push({
          id: `${pref.user_id}_${c.type}`,
          user_id: pref.user_id,
          type: c.type,
          time: c.time,
          timezone: tz,
          enabled: true,
          last_sent: c.last,
        });
      }
    }

    return due;
  }

  static async getUserRoutineData(userId: string): Promise<UserRoutineData | null> {
    const admin = getSupabaseAdmin();

    const { data: profile } = await admin
      .from("profiles")
      .select("full_name, email")
      .eq("id", userId)
      .maybeSingle();

    // Auth email via admin auth API if profile.email missing
    let email = (profile as { email?: string } | null)?.email || "";
    let name = profile?.full_name || "GlowAI user";

    if (!email) {
      try {
        const { data: authUser } = await admin.auth.admin.getUserById(userId);
        email = authUser.user?.email || "";
        if (!name || name === "GlowAI user") {
          name =
            authUser.user?.user_metadata?.full_name ||
            email.split("@")[0] ||
            "GlowAI user";
        }
      } catch {
        /* ignore */
      }
    }

    if (!email) return null;

    let { data: routines } = await admin
      .from("routines")
      .select("*")
      .eq("user_id", userId)
      .order("generated_at", { ascending: false })
      .limit(1);

    if (!routines?.length) {
      const fallback = await admin
        .from("routines")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1);
      routines = fallback.data || [];
    }

    const latest = routines?.[0];
    if (!latest) {
      return {
        user_id: userId,
        user_email: email,
        user_name: name,
        am_routine: {
          steps: [
            {
              step_name: "Cleanse + moisturize + SPF",
              instructions: "Complete your morning basics.",
            },
          ],
        },
        pm_routine: {
          steps: [
            {
              step_name: "Cleanse + treat + moisturize",
              instructions: "Complete your evening basics.",
            },
          ],
        },
      };
    }

    return {
      user_id: userId,
      user_email: email,
      user_name: name,
      am_routine: { steps: mapSteps(latest.am_steps || latest.am_routine) },
      pm_routine: { steps: mapSteps(latest.pm_steps || latest.pm_routine) },
    };
  }

  static async markReminderAsSent(userId: string, type: "AM" | "PM"): Promise<void> {
    const admin = getSupabaseAdmin();
    const field = type === "AM" ? "last_am_sent_at" : "last_pm_sent_at";
    await admin
      .from("notification_preferences")
      .update({ [field]: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("user_id", userId);
  }

  static async processWeeklyReports(): Promise<{ sent: number }> {
    let sent = 0;
    try {
      const users = await this.getUsersWithWeeklyReports();
      for (const user of users) {
        const progressData = await this.calculateWeeklyProgress(user.user_id);
        const ok = await EmailService.sendWeeklyProgressReport({
          userName: user.user_name,
          userEmail: user.user_email,
          weekNumber: progressData.weekNumber,
          streakDays: progressData.streakDays,
          completedRoutines: progressData.completedRoutines,
          tips: progressData.tips,
        });
        if (ok) {
          sent += 1;
          const admin = getSupabaseAdmin();
          await admin
            .from("notification_preferences")
            .update({
              last_weekly_sent_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq("user_id", user.user_id);
        }
      }
    } catch (error) {
      console.error("Error scheduling weekly progress reports:", error);
    }
    return { sent };
  }

  static async getUsersWithWeeklyReports(): Promise<
    Array<{ user_id: string; user_email: string; user_name: string }>
  > {
    const admin = getSupabaseAdmin();
    const { data } = await admin
      .from("notification_preferences")
      .select("user_id, weekly_reports_enabled, weekly_report_day, timezone, last_weekly_sent_at, email_notifications_enabled")
      .eq("weekly_reports_enabled", true)
      .eq("email_notifications_enabled", true);

    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const todayName = dayNames[new Date().getDay()];
    const out: Array<{ user_id: string; user_email: string; user_name: string }> = [];

    for (const pref of data || []) {
      const reportDay = pref.weekly_report_day || "Sunday";
      if (reportDay !== todayName) continue;
      if (pref.last_weekly_sent_at) {
        const days =
          (Date.now() - new Date(pref.last_weekly_sent_at).getTime()) /
          (1000 * 60 * 60 * 24);
        if (days < 6) continue;
      }
      const routineUser = await this.getUserRoutineData(pref.user_id);
      if (routineUser) {
        out.push({
          user_id: routineUser.user_id,
          user_email: routineUser.user_email,
          user_name: routineUser.user_name,
        });
      }
    }
    return out;
  }

  static async calculateWeeklyProgress(userId: string): Promise<{
    weekNumber: number;
    streakDays: number;
    completedRoutines: number;
    tips: string[];
  }> {
    const admin = getSupabaseAdmin();
    const { count } = await admin
      .from("routines")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);

    return {
      weekNumber:
        Math.floor(
          (Date.now() - new Date("2024-01-01").getTime()) / (7 * 24 * 60 * 60 * 1000)
        ) + 1,
      streakDays: 0,
      completedRoutines: count || 0,
      tips: [
        "Keep your SPF in the AM — Indian UV is year-round.",
        "Introduce actives slowly if you notice irritation.",
        "Hydration and sleep show up in your progress photos.",
      ],
    };
  }
}

export function isReminderDue(reminder: ReminderSchedule): boolean {
  const currentHour = hourInTimezone(reminder.timezone);
  const reminderTime = parseInt(reminder.time.split(":")[0], 10);
  return currentHour >= reminderTime && currentHour < reminderTime + 1;
}
