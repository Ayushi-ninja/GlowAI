export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const schema = z.object({
  influencer_id: z.string().uuid().optional(),
  handle: z.string().optional(),
  event_type: z.enum(["click", "conversion"]).default("click"),
  product_name: z.string().optional(),
  amount_inr: z.number().optional().default(0),
  commission_inr: z.number().optional().default(0),
});

/** Public-ish tracker for affiliate clicks/conversions (service role insert). */
export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json());
    const supabase = createClient();

    let influencerId = body.influencer_id;
    if (!influencerId && body.handle) {
      const { data } = await supabase
        .from("influencers")
        .select("id")
        .eq("handle", body.handle.replace(/^@/, ""))
        .maybeSingle();
      influencerId = data?.id;
    }

    if (!influencerId) {
      return NextResponse.json({ success: false, error: "Influencer not found" }, { status: 404 });
    }

    const commission =
      body.commission_inr ||
      (body.event_type === "conversion" ? Number(body.amount_inr || 0) * 0.1 : 0);

    try {
      const admin = getSupabaseAdmin();
      await admin.from("affiliate_events").insert({
        influencer_id: influencerId,
        event_type: body.event_type,
        product_name: body.product_name || null,
        amount_inr: body.amount_inr || 0,
        commission_inr: commission,
      });
    } catch (e) {
      console.error("[affiliate/track]", e);
      return NextResponse.json(
        { success: false, error: "Tracking unavailable — apply migration 007." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: "Invalid payload" }, { status: 400 });
    }
    return NextResponse.json({ success: false, error: "Track failed" }, { status: 500 });
  }
}
