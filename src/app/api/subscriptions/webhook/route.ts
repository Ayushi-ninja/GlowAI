import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const bodyText = await req.text();
    const signature = req.headers.get("x-razorpay-signature");
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || "";

    if (!signature) {
      return NextResponse.json({ success: false, error: "Missing signature" }, { status: 400 });
    }

    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(bodyText)
      .digest("hex");

    if (expectedSignature !== signature) {
      return NextResponse.json({ success: false, error: "Invalid signature" }, { status: 400 });
    }

    const event = JSON.parse(bodyText);
    
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    if (event.event === "payment.captured") {
      const payment = event.payload.payment.entity;
      const amount = payment.amount / 100;
      const userId = payment.notes?.user_id;

      if (userId) {
        const expiresAt = new Date();
        expiresAt.setMonth(expiresAt.getMonth() + (amount > 500 ? 12 : 1));

        await supabaseAdmin.from("profiles").update({
          is_pro: true,
          pro_expires_at: expiresAt.toISOString(),
        }).eq("id", userId);

        await supabaseAdmin.from("subscriptions").insert({
          user_id: userId,
          plan: amount > 500 ? "annual" : "monthly",
          status: "active",
          razorpay_payment_id: payment.id,
          amount_inr: amount,
          ends_at: expiresAt.toISOString(),
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[/api/subscriptions/webhook]", error);
    return NextResponse.json({ success: false, error: "Webhook error" }, { status: 500 });
  }
}
