export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { verifyPaymentSignature } from "@/lib/payments/razorpay";

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      planId,
    } = body as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      planId?: string;
    };

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json({ success: false, error: "Missing payment fields" }, { status: 400 });
    }

    const valid = verifyPaymentSignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    );

    if (!valid) {
      return NextResponse.json({ success: false, error: "Invalid payment signature" }, { status: 400 });
    }

    const months = planId === "pro_yearly" ? 12 : 1;
    const expires = new Date();
    expires.setMonth(expires.getMonth() + months);

    // Prefer service role so Pro flag always writes
    try {
      const admin = getSupabaseAdmin();
      await admin
        .from("profiles")
        .update({
          is_pro: true,
          pro_expires_at: expires.toISOString(),
          razorpay_subscription_id: razorpay_payment_id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);
    } catch {
      await supabase
        .from("profiles")
        .update({
          is_pro: true,
          pro_expires_at: expires.toISOString(),
          razorpay_subscription_id: razorpay_payment_id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);
    }

    return NextResponse.json({
      success: true,
      is_pro: true,
      pro_expires_at: expires.toISOString(),
    });
  } catch (error) {
    console.error("[/api/subscriptions/verify]", error);
    return NextResponse.json({ success: false, error: "Verification failed" }, { status: 500 });
  }
}
