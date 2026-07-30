export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const filter = searchParams.get('filter') || 'all';
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');

    const supabase = createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    let query = supabase
      .from('posts')
      .select(`
        *,
        user:users(name, avatar_url),
        post_likes!left(user_id),
        post_saves!left(user_id)
      `)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    // Apply filter if specified
    if (filter !== 'all') {
      query = query.contains('tagged_concerns', [filter]);
    }

    const { data: posts, error } = await query;

    if (error) {
      throw error;
    }

    // Transform the data to include user's like/save status
    const transformedPosts = posts?.map(post => ({
      ...post,
      user: post.user,
      is_liked: user ? post.post_likes?.some((like: { user_id: string }) => like.user_id === user.id) : false,
      is_saved: user ? post.post_saves?.some((save: { user_id: string }) => save.user_id === user.id) : false,
      post_likes: undefined,
      post_saves: undefined,
    })) || [];

    return NextResponse.json({ 
      success: true,
      posts: transformedPosts
    });

  } catch (error) {
    console.error('Error fetching posts:', error);
    return NextResponse.json(
      { error: "Failed to fetch posts" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { content, image_url, tagged_products, tagged_concerns } = body;

    if (!content || content.trim().length === 0) {
      return NextResponse.json(
        { error: "Content is required" },
        { status: 400 }
      );
    }

    const { data: post, error } = await supabase
      .from('posts')
      .insert({
        user_id: user.id,
        content: content.trim(),
        image_url: image_url || null,
        tagged_products: tagged_products || [],
        tagged_concerns: tagged_concerns || [],
      })
      .select(`
        *,
        user:users(name, avatar_url)
      `)
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({ 
      success: true,
      post
    });

  } catch (error) {
    console.error('Error creating post:', error);
    return NextResponse.json(
      { error: "Failed to create post" },
      { status: 500 }
    );
  }
}

