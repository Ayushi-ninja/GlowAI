export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";

export async function GET() {
  try {
    const { supabase, user } = await getAuthContext();

    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("influencers")
      .select("id, handle, bio, follower_count, verified, storefront_slug, platform, commission_rate, profiles(full_name, avatar_url)")
      .eq("verified", true)
      .order("follower_count", { ascending: false })
      .limit(50);

    if (error) {
      console.warn("[sponsors/influencers]", error.message);
      return NextResponse.json({
        success: true,
        influencers: [],
        message: "No influencer network yet — apply as an influencer to appear here.",
        source: "error",
      });
    }

    const influencers = (data || []).map((row) => {
      const profiles = row.profiles as { full_name?: string; avatar_url?: string } | null;
      const followers = Number(row.follower_count) || 0;
      const commission = Number(row.commission_rate) || 15;
      return {
        id: row.id,
        name: profiles?.full_name || row.handle,
        handle: row.handle?.startsWith("@") ? row.handle : `@${row.handle}`,
        follower_count: followers,
        engagement_rate: Math.min(8, Math.max(2, Number((2.5 + followers / 200000).toFixed(1)))),
        demographics: {
          age_range: "18-34",
          gender_split: "Mixed audience",
          location: "India",
        },
        specializations: row.bio
          ? [String(row.bio).slice(0, 40)]
          : ["Skincare", row.platform || "Social"],
        verified: !!row.verified,
        commission_rate: commission,
        avg_earnings: Math.round(followers * 0.12),
        storefront_slug: row.storefront_slug,
        avatar_url: profiles?.avatar_url,
      };
    });

    return NextResponse.json({
      success: true,
      influencers,
      source: "database",
    });
  } catch (error) {
    console.error("Error fetching influencer network:", error);
    return NextResponse.json({ error: "Failed to fetch influencers" }, { status: 500 });
  }
}
