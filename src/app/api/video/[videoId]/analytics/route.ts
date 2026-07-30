export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import VideoPlatform from "@/lib/video/video-platform";

export async function GET(
  request: NextRequest,
  { params }: { params: { videoId: string } }
) {
  try {
    const supabase = createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const videoId = params.videoId;

    // Verify user has access to this video
    const { data: video } = await supabase
      .from('videos')
      .select('*')
      .eq('id', videoId)
      .single();

    if (!video) {
      return NextResponse.json(
        { error: "Video not found" },
        { status: 404 }
      );
    }

    // Check if user owns the video or has access
    const { data: influencer } = await supabase
      .from('influencers')
      .select('id')
      .eq('user_id', user.id)
      .single();

    const hasAccess = video.influencer_id === influencer?.id || video.visibility === 'public';

    if (!hasAccess) {
      return NextResponse.json(
        { error: "Access denied" },
        { status: 403 }
      );
    }

    const videoPlatform = VideoPlatform.getInstance();
    await videoPlatform.initialize();

    const analytics = await videoPlatform.getVideoAnalytics(videoId);

    return NextResponse.json({
      success: true,
      analytics,
      integration: {
        status: "not_configured",
        is_demo_data: false,
        message: "Video analytics are empty until real tracking events are collected.",
      },
    });

  } catch (error) {
    console.error('Error fetching video analytics:', error);
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 }
    );
  }
}
