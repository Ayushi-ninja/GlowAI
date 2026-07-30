import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("*, skin_profiles(*), routines(*)")
      .eq("id", user.id)
      .eq("routines.is_active", true)
      .maybeSingle();

    return NextResponse.json({
      success: true,
      profile: profile
        ? {
            ...profile,
            email: user.email,
          }
        : {
            id: user.id,
            full_name: user.user_metadata?.full_name || user.email?.split("@")[0] || "User",
            email: user.email,
            is_pro: false,
            skin_profiles: [],
            routines: [],
          },
    });
  } catch (error) {
    console.error("[/api/user/profile]", error);
    return NextResponse.json({ success: false, error: "Failed to fetch profile" }, { status: 500 });
  }
}

const profileUpdateSchema = z.object({
  full_name: z.string().optional(),
  avatar_url: z.string().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const json = await req.json();
    const { full_name, avatar_url } = profileUpdateSchema.parse(json);

    const updates: Record<string, string> = {};
    if (full_name !== undefined) updates.full_name = full_name;
    if (avatar_url !== undefined) updates.avatar_url = avatar_url;

    if (Object.keys(updates).length > 0) {
      await supabase.from("profiles").update(updates).eq("id", user.id);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[/api/user/profile PATCH]", error);
    return NextResponse.json({ success: false, error: "Failed to update profile" }, { status: 500 });
  }
}
