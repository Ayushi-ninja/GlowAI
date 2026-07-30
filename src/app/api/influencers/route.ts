import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const supabase = createClient();
    
    // Fetch verified influencers with post counts, ordered by follower_count desc
    const { data, error } = await supabase
      .from("influencers")
      .select("*, profiles(full_name, avatar_url), posts(count)")
      .eq("verified", true)
      .order("follower_count", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ success: true, influencers: data });
  } catch (error) {
    console.error("[/api/influencers]", error);
    return NextResponse.json({ success: false, error: "Failed to fetch influencers" }, { status: 500 });
  }
}
