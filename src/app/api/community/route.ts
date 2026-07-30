export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient, getAuthContext, getUser } from "@/lib/supabase/server";

const postSchema = z.object({
  content: z.string().min(1).max(2000),
  image_url: z.string().url().optional(),
  media_url: z.string().url().optional(),
  tagged_products: z.array(z.any()).optional().default([]),
  tagged_concerns: z.array(z.string()).optional().default([]),
});

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const cursor = url.searchParams.get("cursor");
    const { supabase } = await getAuthContext();

    let query = supabase
      .from("posts")
      .select("*, profiles(full_name, avatar_url, is_pro)")
      .order("created_at", { ascending: false })
      .limit(20);

    if (cursor) {
      query = query.lt("created_at", cursor);
    }

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json({ success: true, posts: data });
  } catch (error) {
    console.error("[/api/community]", error);
    return NextResponse.json({ success: false, error: "Failed to fetch posts" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });

    const json = await req.json();
    const body = postSchema.parse(json);

    const imageUrl = body.image_url ?? body.media_url;

    const { data, error } = await supabase
      .from("posts")
      .insert({
        user_id: user.id,
        content: body.content,
        image_url: imageUrl,
        tagged_products: body.tagged_products,
        tagged_concerns: body.tagged_concerns,
      })
      .select("*, profiles(full_name, avatar_url, is_pro)")
      .single();

    if (error) throw error;
    return NextResponse.json({ success: true, post: data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: "Invalid request", details: error.flatten() }, { status: 400 });
    }
    console.error("[/api/community]", error);
    return NextResponse.json({ success: false, error: "Failed to create post" }, { status: 500 });
  }
}
