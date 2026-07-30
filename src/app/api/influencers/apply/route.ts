export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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
    const {
      handle,
      platform,
      follower_count,
      instagram_url,
      youtube_url,
      tiktok_url,
      bio,
      content_focus,
      audience_demographics,
      collaboration_interests,
      contact_email,
      why_glowai,
    } = body;

    // Validation
    if (!handle || !platform || !follower_count || !bio || !contact_email || !why_glowai) {
      return NextResponse.json(
        { error: "Required fields are missing" },
        { status: 400 }
      );
    }

    if (follower_count < 1000) {
      return NextResponse.json(
        { error: "Minimum follower count is 1,000" },
        { status: 400 }
      );
    }

    // Check if user already has an application
    const { data: existingInfluencer } = await supabase
      .from('influencers')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (existingInfluencer) {
      return NextResponse.json(
        { error: "You already have an influencer application" },
        { status: 400 }
      );
    }

    // Generate unique storefront slug
    const baseSlug = handle.replace('@', '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const slug = `${baseSlug}-${Date.now()}`;

    // Create influencer application
    const { data: influencer, error } = await supabase
      .from('influencers')
      .insert({
        user_id: user.id,
        handle,
        platform,
        follower_count,
        storefront_slug: slug,
        bio,
        verified: false, // Needs manual review
        requires_disclosure: true,
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    // Store additional application details in a separate table for review
    const { error: detailsError } = await supabase
      .from('influencer_applications')
      .insert({
        influencer_id: influencer.id,
        instagram_url,
        youtube_url,
        tiktok_url,
        content_focus,
        audience_demographics,
        collaboration_interests,
        contact_email,
        why_glowai,
        status: 'pending',
        submitted_at: new Date().toISOString(),
      });

    if (detailsError) {
      throw detailsError;
    }

    return NextResponse.json({ 
      success: true,
      message: "Application submitted successfully",
      influencer
    });

  } catch (error) {
    console.error('Error submitting influencer application:', error);
    return NextResponse.json(
      { error: "Failed to submit application" },
      { status: 500 }
    );
  }
}

