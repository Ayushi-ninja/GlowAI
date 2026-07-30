import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const planSchema = z.object({
  plan: z.enum(["monthly", "annual"]),
});

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });

    const json = await req.json();
    const { plan } = planSchema.parse(json);

    const amount = plan === "annual" ? 149900 : 19900; // in paise

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID || "",
      key_secret: process.env.RAZORPAY_KEY_SECRET || "",
    });

    const order = await razorpay.orders.create({
      amount,
      currency: "INR",
      notes: { user_id: user.id }
    });

    return NextResponse.json({
      success: true,
      orderId: order.id,
      keyId: process.env.RAZORPAY_KEY_ID,
      amount,
      currency: "INR"
    });
  } catch (error) {
    console.error("[/api/subscriptions]", error);
    return NextResponse.json({ success: false, error: "Failed to create subscription order" }, { status: 500 });
  }
}
