export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getEnv } from "@/lib/env";
import { createProCheckoutOrder } from "@/lib/payments/razorpay";

export async function POST(request: NextRequest) {
  try {
    const env = getEnv();
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
      return NextResponse.json(
        {
          success: false,
          error: "Razorpay not configured",
          fallback: "whatsapp",
        },
        { status: 503 }
      );
    }

    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { planId } = body as { planId?: string };

    if (!planId || !["pro_monthly", "pro_yearly"].includes(planId)) {
      return NextResponse.json({ success: false, error: "Invalid plan ID" }, { status: 400 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, is_pro")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.is_pro) {
      return NextResponse.json(
        { success: false, error: "You already have Glow Pro" },
        { status: 400 }
      );
    }

    const order = await createProCheckoutOrder(
      planId,
      user.id,
      user.email || ""
    );

    if (!order.success) {
      return NextResponse.json(
        { success: false, error: order.error || "Failed to create order", fallback: "whatsapp" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      orderId: order.orderId,
      amount: order.amount,
      currency: order.currency,
      keyId: order.keyId,
      planId: order.planId,
      planName: order.planName,
      prefill: {
        name: profile?.full_name || user.user_metadata?.full_name || "",
        email: user.email || "",
      },
    });
  } catch (error) {
    console.error("[/api/subscriptions/create]", error);
    return NextResponse.json(
      { success: false, error: "Failed to create subscription", fallback: "whatsapp" },
      { status: 500 }
    );
  }
}
