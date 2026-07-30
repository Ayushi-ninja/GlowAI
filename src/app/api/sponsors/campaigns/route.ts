export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const createSchema = z.object({
  brand_name: z.string().min(1).max(120),
  title: z.string().min(1).max(160),
  description: z.string().max(2000).optional().default(""),
  package_type: z.enum(["starter", "growth", "premium", "enterprise"]),
  budget: z.coerce.number().min(0),
  start_date: z.string().min(4),
  end_date: z.string().min(4),
  target_audience: z.array(z.string()).optional().default([]),
  requirements: z.string().optional().default(""),
  deliverables: z.array(z.string()).optional().default([]),
});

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

    const { data, error } = await supabase
      .from("sponsor_campaigns")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({
        success: true,
        campaigns: [],
        message: "Run migration 007 to enable sponsor campaigns.",
      });
    }

    return NextResponse.json({ success: true, campaigns: data || [] });
  } catch (error) {
    console.error("[/api/sponsors/campaigns GET]", error);
    return NextResponse.json({ error: "Failed to fetch campaigns" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = createSchema.parse(await request.json());

    const { data, error } = await supabase
      .from("sponsor_campaigns")
      .insert({
        user_id: user.id,
        brand_name: body.brand_name,
        title: body.title,
        description: body.description,
        package_type: body.package_type,
        budget: body.budget,
        start_date: body.start_date,
        end_date: body.end_date,
        status: "draft",
        target_audience: body.target_audience,
        requirements: body.requirements,
        deliverables: body.deliverables,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json(
        {
          success: false,
          error: "Could not create campaign. Apply migration 007_sponsors_affiliates_chat.sql.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, campaign: data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Invalid campaign data", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[/api/sponsors/campaigns POST]", error);
    return NextResponse.json({ error: "Failed to create campaign" }, { status: 500 });
  }
}
