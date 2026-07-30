export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SupabaseServerClient = ReturnType<typeof createSupabaseServerClient>;

export async function GET(request: NextRequest) {
  try {
    const supabase = createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    // Get influencer profile
    const { data: influencer, error: influencerError } = await supabase
      .from('influencers')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (influencerError || !influencer) {
      return NextResponse.json(
        { error: "Influencer profile not found" },
        { status: 404 }
      );
    }

    // Get user details
    const { data: userDetails } = await supabase
      .from('users')
      .select('name, email')
      .eq('id', user.id)
      .single();

    const totalEarnings = await calculateTotalEarnings(influencer.id, supabase);

    return NextResponse.json({
      success: true,
      profile: {
        ...influencer,
        total_earnings: totalEarnings,
        commission_rate: 15, // Default commission rate
        earnings_integration: {
          status: "not_configured",
          is_demo_data: false,
        },
        user_details: userDetails
      }
    });

  } catch (error) {
    console.error('Error fetching influencer profile:', error);
    return NextResponse.json(
      { error: "Failed to fetch profile" },
      { status: 500 }
    );
  }
}

async function calculateTotalEarnings(influencerId: string, supabase: SupabaseServerClient): Promise<number> {
  try {
    void influencerId;
    void supabase;
    return 0;
  } catch (error) {
    console.error('Error calculating earnings:', error);
    return 0;
  }
}

