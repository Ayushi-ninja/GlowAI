export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/supabase/server";

const answerSchema = z.object({
  answer: z.string().trim().min(10).max(8000),
  dermatologist_id: z.string().min(1).max(80).optional(),
});

/** Answer a Q&A thread (Glow Pro). */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { supabase, user } = await getAuthContext();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("is_pro, full_name")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile?.is_pro) {
      return NextResponse.json({ error: "Glow Pro required" }, { status: 403 });
    }

    const threadId = params.id;
    if (!threadId) {
      return NextResponse.json({ error: "Thread ID required" }, { status: 400 });
    }

    const body = answerSchema.parse(await request.json());
    const now = new Date().toISOString();

    const updates: Record<string, unknown> = {
      answer: body.answer,
      status: "answered",
      answered_at: now,
      updated_at: now,
    };

    if (body.dermatologist_id) {
      updates.dermatologist_id = body.dermatologist_id;
    }

    const { data, error } = await supabase
      .from("dermatologist_qa")
      .update(updates)
      .eq("id", threadId)
      .select(
        `
        *,
        profiles(full_name),
        dermatologist:dermatologists(name, credentials)
      `
      )
      .maybeSingle();

    if (error) {
      console.error("[qa answer PATCH]", error);
      return NextResponse.json(
        { error: "Could not save answer", details: error.message },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      thread: formatThread(data),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid answer", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[/api/dermatologists/qa answer]", error);
    return NextResponse.json({ error: "Failed to answer" }, { status: 500 });
  }
}

function formatThread(thread: Record<string, unknown>) {
  const answerText =
    typeof thread.answer === "string"
      ? thread.answer
      : (thread.answer as { content?: string } | null)?.content;

  const derm = thread.dermatologist as
    | { name?: string; credentials?: string }
    | null
    | undefined;

  return {
    ...thread,
    answer: answerText
      ? {
          content: answerText,
          created_at: (thread.answered_at as string) || (thread.updated_at as string) || "",
        }
      : undefined,
    dermatologist: derm?.name
      ? { name: derm.name, credentials: derm.credentials || "" }
      : thread.dermatologist
        ? thread.dermatologist
        : answerText
          ? { name: "GlowAI Expert", credentials: "Verified answer" }
          : undefined,
  };
}
