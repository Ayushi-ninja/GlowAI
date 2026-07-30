interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

interface RoutineReminderData {
  userName: string;
  userEmail: string;
  routineType: "AM" | "PM";
  routine: {
    steps: Array<{
      step_name: string;
      instructions: string;
      product?: {
        name: string;
        brand: string;
      };
    }>;
  };
  preferences: {
    reminderTime: string;
    timezone: string;
  };
}

async function deliverEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ sent: boolean; mode: "resend" | "console" }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.RESEND_FROM_EMAIL || "GlowAI <onboarding@resend.dev>";

  if (!apiKey) {
    console.info("[EmailService] RESEND_API_KEY not set — logging email instead of sending:", {
      to: params.to,
      subject: params.subject,
    });
    return { sent: true, mode: "console" };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error("[EmailService] Resend failed:", res.status, body);
    return { sent: false, mode: "resend" };
  }

  return { sent: true, mode: "resend" };
}

export class EmailService {
  private static baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  static async sendRoutineReminder(data: RoutineReminderData): Promise<boolean> {
    try {
      const template = this.generateRoutineReminderTemplate(data);
      const result = await deliverEmail({
        to: data.userEmail,
        subject: template.subject,
        html: template.html,
        text: template.text,
      });
      return result.sent;
    } catch (error) {
      console.error("Failed to send routine reminder email:", error);
      return false;
    }
  }

  /** Expose delivery mode for API responses */
  static async sendRoutineReminderDetailed(
    data: RoutineReminderData
  ): Promise<{ success: boolean; mode: "resend" | "console" }> {
    const template = this.generateRoutineReminderTemplate(data);
    const result = await deliverEmail({
      to: data.userEmail,
      subject: template.subject,
      html: template.html,
      text: template.text,
    });
    return { success: result.sent, mode: result.mode };
  }

  private static generateRoutineReminderTemplate(data: RoutineReminderData): EmailTemplate {
    const { userName, routineType, routine, preferences } = data;
    const timeOfDay = routineType === "AM" ? "Morning" : "Evening";
    const emoji = routineType === "AM" ? "🌅" : "🌙";
    const steps = Array.isArray(routine.steps) ? routine.steps : [];

    const subject = `${emoji} Your ${timeOfDay} Skincare Routine Reminder`;

    const html = `
      <!DOCTYPE html>
      <html>
      <body style="font-family: DM Sans, sans-serif; background:#FAF7F2; margin:0; padding:24px;">
        <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;">
          <div style="background:#C9847A;color:#fff;padding:24px;text-align:center;">
            <h2 style="margin:0;">${emoji} ${timeOfDay} Routine Reminder</h2>
          </div>
          <div style="padding:24px;color:#2C2420;">
            <p>Hi ${userName}, it's time for your ${timeOfDay.toLowerCase()} skincare routine.</p>
            ${steps
              .map(
                (step, index) => `
              <div style="background:#FAF7F2;border-radius:12px;padding:16px;margin:12px 0;border-left:4px solid #C9847A;">
                <strong>${index + 1}. ${step.step_name || "Step"}</strong>
                <p style="margin:8px 0 0;color:#8C8078;">${step.instructions || ""}</p>
                ${
                  step.product
                    ? `<p style="margin:8px 0 0;font-size:13px;">${step.product.name} · ${step.product.brand}</p>`
                    : ""
                }
              </div>`
              )
              .join("")}
            <p style="text-align:center;margin-top:24px;">
              <a href="${this.baseUrl}/dashboard" style="background:#C9847A;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;">View Full Routine</a>
            </p>
            <p style="color:#8C8078;font-size:12px;">Scheduled for ${preferences.reminderTime} (${preferences.timezone})</p>
          </div>
        </div>
      </body>
      </html>
    `;

    const text = `
GlowAI — ${subject}

Hi ${userName},

It's time for your ${timeOfDay.toLowerCase()} skincare routine!

${steps
  .map(
    (step, index) =>
      `Step ${index + 1}: ${step.step_name}\n${step.instructions}${
        step.product ? `\nProduct: ${step.product.name} by ${step.product.brand}` : ""
      }`
  )
  .join("\n\n")}

View your routine: ${this.baseUrl}/dashboard
`;

    return { subject, html, text };
  }

  static async sendWeeklyProgressReport(data: {
    userName: string;
    userEmail: string;
    weekNumber: number;
    streakDays: number;
    completedRoutines: number;
    tips: string[];
  }): Promise<boolean> {
    try {
      const subject = `Your Weekly Skincare Progress Report`;
      const html = `<p>Hi ${data.userName},</p><p>Week ${data.weekNumber}: ${data.streakDays}-day streak, ${data.completedRoutines} routines completed.</p><ul>${data.tips.map((t) => `<li>${t}</li>`).join("")}</ul>`;
      const text = `Week ${data.weekNumber}: ${data.streakDays}-day streak, ${data.completedRoutines} routines.`;
      const result = await deliverEmail({
        to: data.userEmail,
        subject,
        html,
        text,
      });
      return result.sent;
    } catch (error) {
      console.error("Failed to send weekly progress report:", error);
      return false;
    }
  }

  static async sendGlowOracle(data: {
    userName: string;
    userEmail: string;
    oracleText: string;
    mantra: string;
    tip: string;
  }): Promise<boolean> {
    try {
      const subject = "Your Glow Oracle for the week · GlowAI";
      const html = `
        <div style="font-family:Georgia,serif;background:#0a0a0f;color:#e8e4f0;padding:32px;">
          <h1 style="color:#c9a86e;">Glow Oracle</h1>
          <p>Hi ${data.userName},</p>
          <p style="line-height:1.7;">${data.oracleText}</p>
          <p style="margin-top:24px;font-size:20px;">${data.mantra}</p>
          <p style="color:#a898c8;">Tip: ${data.tip}</p>
          <p><a href="${this.baseUrl}/dashboard" style="color:#c9847a;">Open in GlowAI</a></p>
        </div>`;
      const text = `${data.oracleText}\n\nMantra: ${data.mantra}\nTip: ${data.tip}`;
      const result = await deliverEmail({
        to: data.userEmail,
        subject,
        html,
        text,
      });
      return result.sent;
    } catch (error) {
      console.error("Failed to send Glow Oracle email:", error);
      return false;
    }
  }

  static async sendProSubscriptionReminder(data: {
    userName: string;
    userEmail: string;
    trialEndsAt: string;
  }): Promise<boolean> {
    try {
      const subject = `Your GlowAI Pro Trial Ends Soon`;
      const html = `<p>Hi ${data.userName},</p><p>Your trial ends on ${data.trialEndsAt}. <a href="${this.baseUrl}/pro">Upgrade to keep Pro features</a>.</p>`;
      const text = `Hi ${data.userName}, your trial ends on ${data.trialEndsAt}. Upgrade: ${this.baseUrl}/pro`;
      const result = await deliverEmail({
        to: data.userEmail,
        subject,
        html,
        text,
      });
      return result.sent;
    } catch (error) {
      console.error("Failed to send Pro subscription reminder:", error);
      return false;
    }
  }
}
