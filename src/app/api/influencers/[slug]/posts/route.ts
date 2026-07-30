export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export async function GET(
  _request: NextRequest,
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

    const { data: influencer } = await supabase
      .from("influencers")
      .select("id, user_id")
      .eq("storefront_slug", slug)
      .maybeSingle();

    if (!influencer?.user_id) {
      return NextResponse.json(
        { error: "Influencer not found" },
        { status: 404 }
      );
    }

    const admin = getSupabaseAdmin();
    const { data: posts, error } = await admin
      .from("posts")
      .select("*")
      .eq("user_id", influencer.user_id)
      .order("created_at", { ascending: false })
      .limit(10);

    if (error) throw error;

    return NextResponse.json({
      success: true,
      posts: posts || [],
    });
  } catch (error) {
    console.error("Error fetching influencer posts:", error);
    return NextResponse.json(
      { error: "Failed to fetch posts" },
      { status: 500 }
    );
  }
}
