export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(
  req: NextRequest,
  { params }: { params: { roomId: string; messageId: string } }
) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const content = String(body.content || "").trim();
  if (!content) return NextResponse.json({ error: "Content required" }, { status: 400 });

  const { data, error } = await supabase
    .from("chat_messages")
    .update({
      content,
      updated_at: new Date().toISOString(),
      metadata: { edited_at: new Date().toISOString() },
    })
    .eq("id", params.messageId)
    .eq("user_id", user.id)
    .eq("room_id", params.roomId)
    .select("*")
    .maybeSingle();

  if (error) return NextResponse.json({ error: "Edit failed" }, { status: 500 });
  return NextResponse.json({ success: true, message: data });
}
