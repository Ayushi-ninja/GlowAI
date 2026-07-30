export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const slug = params.slug;
    
    if (!slug) {
      return NextResponse.json(
        { error: "Influencer slug is required" },
        { status: 400 }
      );
    }

    const supabase = createSupabaseServerClient();

    // Fetch influencer profile
    const { data: influencer, error: influencerError } = await supabase
      .from('influencers')
      .select(`
        *,
        user:users(name, avatar_url)
      `)
      .eq('storefront_slug', slug)
      .eq('verified', true) // Only show verified influencers
      .single();

    if (influencerError || !influencer) {
      return NextResponse.json(
        { error: "Influencer not found" },
        { status: 404 }
      );
    }

    // Fetch social links from application details
    const { data: application } = await supabase
      .from('influencer_applications')
      .select('instagram_url, youtube_url, tiktok_url')
      .eq('influencer_id', influencer.id)
      .single();

    return NextResponse.json({ 
      success: true,
      influencer: {
        ...influencer,
        social_links: application || {}
      }
    });

  } catch (error) {
    console.error('Error fetching influencer:', error);
    return NextResponse.json(
      { error: "Failed to fetch influencer" },
      { status: 500 }
    );
  }
}
