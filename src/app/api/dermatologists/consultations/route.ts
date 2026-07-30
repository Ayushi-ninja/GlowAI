export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";

/** List the current user's consultation booking requests. */
export async function GET() {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("consultation_requests")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("[consultations GET]", error.message);
      return NextResponse.json({
        success: true,
        requests: [],
        message: error.message,
      });
    }

    return NextResponse.json({ success: true, requests: data || [] });
  } catch (error) {
    console.error("[/api/dermatologists/consultations]", error);
    return NextResponse.json({ error: "Failed to load consultations" }, { status: 500 });
  }
}
