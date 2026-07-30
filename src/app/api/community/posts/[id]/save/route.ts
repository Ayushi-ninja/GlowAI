export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const postId = params.id;
    
    if (!postId) {
      return NextResponse.json(
        { error: "Post ID is required" },
        { status: 400 }
      );
    }

    const supabase = createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    // Check if already saved
    const { data: existingSave } = await supabase
      .from('post_saves')
      .select('*')
      .eq('post_id', postId)
      .eq('user_id', user.id)
      .single();

    if (existingSave) {
      // Unsave the post
      await supabase
        .from('post_saves')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', user.id);

      // Decrement saves count
      await supabase
        .from('posts')
        .update({ saves_count: supabase.rpc('decrement', { count: 1, table: 'posts', column: 'saves_count', id: postId }) })
        .eq('id', postId);

      return NextResponse.json({ 
        success: true,
        saved: false
      });
    } else {
      // Save the post
      await supabase
        .from('post_saves')
        .insert({
          post_id: postId,
          user_id: user.id,
        });

      // Increment saves count
      await supabase.rpc('increment_post_saves', { p_post_id: postId });

      return NextResponse.json({ 
        success: true,
        saved: true
      });
    }

  } catch (error) {
    console.error('Error toggling save:', error);
    return NextResponse.json(
      { error: "Failed to toggle save" },
      { status: 500 }
    );
  }
}
