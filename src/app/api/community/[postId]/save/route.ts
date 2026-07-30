import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  { params }: { params: { postId: string } }
) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const postId = params.postId;
    if (!postId || postId.startsWith("demo-") || postId.startsWith("local-")) {
      return NextResponse.json(
        { success: false, error: "Demo pins cannot be saved to the server" },
        { status: 400 }
      );
    }

    const { data: existing } = await supabase
      .from("post_saves")
      .select("post_id")
      .eq("user_id", user.id)
      .eq("post_id", postId)
      .maybeSingle();

    const { data: post } = await supabase
      .from("posts")
      .select("saves_count")
      .eq("id", postId)
      .maybeSingle();

    const current = Number(post?.saves_count ?? 0);

    if (existing) {
      await supabase.from("post_saves").delete().eq("user_id", user.id).eq("post_id", postId);
      const next = Math.max(0, current - 1);
      if (post) {
        await supabase.from("posts").update({ saves_count: next }).eq("id", postId);
      }
      return NextResponse.json({ success: true, saved: false, count: next });
    }

    const { error: insertError } = await supabase.from("post_saves").insert({
      user_id: user.id,
      post_id: postId,
    });
    if (insertError) throw insertError;

    const next = current + 1;
    if (post) {
      await supabase.from("posts").update({ saves_count: next }).eq("id", postId);
    }

    return NextResponse.json({ success: true, saved: true, count: next });
  } catch (error) {
    console.error("[/api/community/[postId]/save]", error);
    return NextResponse.json(
      { success: false, error: "Failed to toggle save. Run migration 006 if post_saves is missing." },
      { status: 500 }
    );
  }
}
