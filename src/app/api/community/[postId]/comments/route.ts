export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";

const commentSchema = z.object({
  content: z.string().min(1).max(1000),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: { postId: string } }
) {
  try {
    const { supabase } = await getAuthContext();
    const { data, error } = await supabase
      .from("comments")
      .select("*, profiles(full_name, avatar_url, is_pro)")
      .eq("post_id", params.postId)
      .order("created_at", { ascending: true });

    if (error) throw error;
    return NextResponse.json({ success: true, comments: data });
  } catch (error) {
    console.error("[/api/community/[postId]/comments]", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch comments" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { postId: string } }
) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const json = await req.json();
    const { content } = commentSchema.parse(json);

    const { data, error } = await supabase
      .from("comments")
      .insert({
        post_id: params.postId,
        user_id: user.id,
        content,
      })
      .select("*, profiles(full_name, avatar_url, is_pro)")
      .single();

    if (error) throw error;

    const { data: post } = await supabase
      .from("posts")
      .select("comments_count")
      .eq("id", params.postId)
      .maybeSingle();

    if (post) {
      await supabase
        .from("posts")
        .update({ comments_count: (post.comments_count || 0) + 1 })
        .eq("id", params.postId);
    }

    return NextResponse.json({ success: true, comment: data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Invalid request", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[/api/community/[postId]/comments]", error);
    return NextResponse.json(
      { success: false, error: "Failed to create comment" },
      { status: 500 }
    );
  }
}
