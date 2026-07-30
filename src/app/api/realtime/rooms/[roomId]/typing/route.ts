export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Lightweight no-op typing endpoint so RealtimeChat does not 404. */
export async function GET(
  _req: NextRequest,
  { params }: { params: { roomId: string } }
) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ success: true, typingUsers: [] });
}

export async function POST(
  req: NextRequest,
  { params }: { params: { roomId: string } }
) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await req.json();
  } catch {
    // body is optional
  }

  return NextResponse.json({ success: true, roomId: params.roomId, typingUsers: [] });
}
