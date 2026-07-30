export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";

const postSchema = z.object({
  product_name: z.string().min(1).max(200),
  brand: z.string().max(120).optional(),
  category: z.string().max(80).optional(),
  ingredients: z.array(z.string()).optional().default([]),
  photo_url: z.string().optional().nullable(),
  is_active: z.boolean().optional().default(true),
});

export async function GET() {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("user_shelf")
      .select("*")
      .eq("user_id", user.id)
      .order("added_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        {
          error: "Could not load shelf. Apply migration 011_seven_features.sql.",
          details: error.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, products: data || [] });
  } catch (error) {
    console.error("[/api/shelf GET]", error);
    return NextResponse.json({ error: "Failed to fetch shelf" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = postSchema.parse(await req.json());
    const { data, error } = await supabase
      .from("user_shelf")
      .insert({
        user_id: user.id,
        product_name: body.product_name,
        brand: body.brand || null,
        category: body.category || null,
        ingredients: body.ingredients || [],
        photo_url: body.photo_url || null,
        is_active: body.is_active,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Could not add product", details: error.message },
        { status: 500 }
      );
    }

    await supabase.from("skin_events").insert({
      user_id: user.id,
      event_type: "product_added",
      event_data: {
        product_name: body.product_name,
        brand: body.brand,
      },
    });

    return NextResponse.json({ success: true, product: data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid product", details: error.flatten() }, { status: 400 });
    }
    console.error("[/api/shelf POST]", error);
    return NextResponse.json({ error: "Failed to add product" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const id = new URL(req.url).searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 });
    }

    const { data: existing } = await supabase
      .from("user_shelf")
      .select("product_name")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    const { error } = await supabase
      .from("user_shelf")
      .update({ is_active: false })
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (existing) {
      await supabase.from("skin_events").insert({
        user_id: user.id,
        event_type: "product_removed",
        event_data: { product_name: existing.product_name },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[/api/shelf DELETE]", error);
    return NextResponse.json({ error: "Failed to remove product" }, { status: 500 });
  }
}
