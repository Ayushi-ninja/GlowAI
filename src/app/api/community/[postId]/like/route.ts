import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  { params }: { params: { postId: string } }
) {
  try {
    const { supabase, user } = await getAuthContext();

    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const postId = params.postId;

    const { data: existingLike } = await supabase
      .from("post_likes")
      .select("id")
      .eq("user_id", user.id)
      .eq("post_id", postId)
      .maybeSingle();

    if (existingLike) {
      await supabase
        .from("post_likes")
        .delete()
        .eq("user_id", user.id)
        .eq("post_id", postId);

      const { data: post } = await supabase
        .from("posts")
        .select("likes_count")
        .eq("id", postId)
        .maybeSingle();

      const next = Math.max(0, (post?.likes_count || 1) - 1);
      await supabase.from("posts").update({ likes_count: next }).eq("id", postId);
      return NextResponse.json({ success: true, liked: false, count: next });
    }

    await supabase.from("post_likes").insert({ user_id: user.id, post_id: postId });
    const { data: post } = await supabase
      .from("posts")
      .select("likes_count")
      .eq("id", postId)
      .maybeSingle();

    const next = (post?.likes_count || 0) + 1;
    await supabase.from("posts").update({ likes_count: next }).eq("id", postId);
    return NextResponse.json({ success: true, liked: true, count: next });
  } catch (error) {
    console.error("[/api/community/[postId]/like]", error);
    return NextResponse.json({ success: false, error: "Failed to toggle like" }, { status: 500 });
  }
}
