export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { roomId: string; messageId: string } }
) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await supabase
    .from("chat_messages")
    .delete()
    .eq("id", params.messageId)
    .eq("user_id", user.id)
    .eq("room_id", params.roomId);

  return NextResponse.json({ success: true });
}
