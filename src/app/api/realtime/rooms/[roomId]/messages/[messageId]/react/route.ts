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
  const emoji = String(body.emoji || "👍");

  const { data: msg } = await supabase
    .from("chat_messages")
    .select("reactions")
    .eq("id", params.messageId)
    .eq("room_id", params.roomId)
    .maybeSingle();

  const reactions = Array.isArray(msg?.reactions) ? [...msg.reactions] : [];
  reactions.push({
    emoji,
    user_id: user.id,
    created_at: new Date().toISOString(),
  });

  await supabase
    .from("chat_messages")
    .update({ reactions })
    .eq("id", params.messageId);

  return NextResponse.json({ success: true, reactions });
}
