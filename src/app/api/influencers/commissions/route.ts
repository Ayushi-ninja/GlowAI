export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data: influencer } = await supabase
      .from("influencers")
      .select("id, handle")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!influencer) {
      return NextResponse.json({ error: "Influencer profile not found" }, { status: 404 });
    }

    const { data: events, error } = await supabase
      .from("affiliate_events")
      .select("*")
      .eq("influencer_id", influencer.id)
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) {
      // Table may not exist yet
      return NextResponse.json({
        success: true,
        commission: {
          total_earnings: 0,
          monthly_earnings: 0,
          pending_payouts: 0,
          total_clicks: 0,
          total_conversions: 0,
          conversion_rate: 0,
          top_products: [],
          monthly_stats: [],
          payout_history: [],
        },
        integration: {
          status: "pending_migration",
          is_demo_data: false,
          message:
            "Run migration 007_sponsors_affiliates_chat.sql to enable affiliate event tracking.",
        },
      });
    }

    const rows = events || [];
    const clicks = rows.filter((e) => e.event_type === "click");
    const conversions = rows.filter((e) => e.event_type === "conversion");
    const totalEarnings = conversions.reduce(
      (sum, e) => sum + Number(e.commission_inr || 0),
      0
    );

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const monthlyEarnings = conversions
      .filter((e) => new Date(e.created_at) >= monthStart)
      .reduce((sum, e) => sum + Number(e.commission_inr || 0), 0);

    const productMap = new Map<string, { name: string; clicks: number; conversions: number; earnings: number }>();
    for (const e of rows) {
      const name = e.product_name || "Untitled product";
      const cur = productMap.get(name) || { name, clicks: 0, conversions: 0, earnings: 0 };
      if (e.event_type === "click") cur.clicks += 1;
      if (e.event_type === "conversion") {
        cur.conversions += 1;
        cur.earnings += Number(e.commission_inr || 0);
      }
      productMap.set(name, cur);
    }

    const top_products = Array.from(productMap.values())
      .sort((a, b) => b.earnings - a.earnings || b.clicks - a.clicks)
      .slice(0, 5);

    // Last 6 months rollup
    const monthly_stats: Array<{ month: string; earnings: number; clicks: number; conversions: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleString("en-IN", { month: "short", year: "numeric" });
      const inMonth = rows.filter((e) => String(e.created_at).startsWith(key));
      monthly_stats.push({
        month: label,
        earnings: inMonth
          .filter((e) => e.event_type === "conversion")
          .reduce((s, e) => s + Number(e.commission_inr || 0), 0),
        clicks: inMonth.filter((e) => e.event_type === "click").length,
        conversions: inMonth.filter((e) => e.event_type === "conversion").length,
      });
    }

    const conversion_rate =
      clicks.length > 0 ? Number(((conversions.length / clicks.length) * 100).toFixed(1)) : 0;

    return NextResponse.json({
      success: true,
      commission: {
        total_earnings: totalEarnings,
        monthly_earnings: monthlyEarnings,
        pending_payouts: monthlyEarnings,
        total_clicks: clicks.length,
        total_conversions: conversions.length,
        conversion_rate,
        top_products,
        monthly_stats,
        payout_history: [],
      },
      integration: {
        status: "live",
        is_demo_data: false,
        message:
          rows.length === 0
            ? "Tracking is live. No affiliate events yet — share your storefront links to start earning."
            : `Tracking ${rows.length} events for @${influencer.handle}.`,
      },
    });
  } catch (error) {
    console.error("[/api/influencers/commissions]", error);
    return NextResponse.json({ error: "Failed to fetch commission data" }, { status: 500 });
  }
}
