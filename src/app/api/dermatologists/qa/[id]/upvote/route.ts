export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const threadId = params.id;
    
    if (!threadId) {
      return NextResponse.json(
        { error: "Thread ID is required" },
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

    // Check if user is Pro
    const { data: userProfile } = await supabase
      .from('users')
      .select('is_pro')
      .eq('id', user.id)
      .single();

    if (!userProfile?.is_pro) {
      return NextResponse.json(
        { error: "Pro subscription required" },
        { status: 403 }
      );
    }

    // Check if user already upvoted
    const { data: existingUpvote } = await supabase
      .from('qa_upvotes')
      .select('*')
      .eq('thread_id', threadId)
      .eq('user_id', user.id)
      .single();

    if (existingUpvote) {
      // Remove upvote (database trigger handles upvotes count decrement)
      const { error: deleteError } = await supabase
        .from('qa_upvotes')
        .delete()
        .eq('thread_id', threadId)
        .eq('user_id', user.id);

      if (deleteError) throw deleteError;

      return NextResponse.json({ 
        success: true,
        upvoted: false
      });
    } else {
      // Add upvote (database trigger handles upvotes count increment)
      const { error: insertError } = await supabase
        .from('qa_upvotes')
        .insert({
          thread_id: threadId,
          user_id: user.id,
          created_at: new Date().toISOString(),
        });

      if (insertError) throw insertError;

      return NextResponse.json({ 
        success: true,
        upvoted: true
      });
    }

  } catch (error) {
    console.error('Error toggling upvote:', error);
    return NextResponse.json(
      { error: "Failed to toggle upvote" },
      { status: 500 }
    );
  }
}
