export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const postSchema = z.object({
  content: z.string().min(1).max(4000),
  type: z.enum(["text", "image", "product_share", "routine_share"]).optional().default("text"),
  metadata: z.record(z.unknown()).optional().default({}),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: { roomId: string } }
) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("chat_messages")
      .select("*, profiles(full_name, avatar_url)")
      .eq("room_id", params.roomId)
      .order("created_at", { ascending: true })
      .limit(100);

    if (error) {
      return NextResponse.json({
        success: true,
        messages: [],
        message: "Chat table unavailable — run migration 007.",
      });
    }

    const messages = (data || []).map((row) => {
      const profiles = row.profiles as { full_name?: string; avatar_url?: string } | null;
      return {
        id: row.id,
        room_id: row.room_id,
        user_id: row.user_id,
        content: row.content,
        type: row.type,
        metadata: row.metadata || {},
        reactions: row.reactions || [],
        created_at: row.created_at,
        updated_at: row.updated_at,
        user: {
          name: profiles?.full_name || "User",
          avatar_url: profiles?.avatar_url,
        },
      };
    });

    return NextResponse.json({ success: true, messages });
  } catch (error) {
    console.error("[realtime messages GET]", error);
    return NextResponse.json({ error: "Failed to load messages" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { roomId: string } }
) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = postSchema.parse(await req.json());

    const { data, error } = await supabase
      .from("chat_messages")
      .insert({
        room_id: params.roomId,
        user_id: user.id,
        content: body.content,
        type: body.type,
        metadata: body.metadata,
      })
      .select("*, profiles(full_name, avatar_url)")
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: "Could not send message. Apply migration 007." },
        { status: 500 }
      );
    }

    const profiles = data.profiles as { full_name?: string; avatar_url?: string } | null;
    return NextResponse.json({
      success: true,
      message: {
        id: data.id,
        room_id: data.room_id,
        user_id: data.user_id,
        content: data.content,
        type: data.type,
        metadata: data.metadata || {},
        reactions: data.reactions || [],
        created_at: data.created_at,
        updated_at: data.updated_at,
        user: {
          name: profiles?.full_name || "User",
          avatar_url: profiles?.avatar_url,
        },
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid message" }, { status: 400 });
    }
    console.error("[realtime messages POST]", error);
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
