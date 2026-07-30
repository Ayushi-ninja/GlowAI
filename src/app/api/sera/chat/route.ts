import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { chatWithSera, streamChatWithSera } from "@/lib/sera";
import { getAuthContext } from "@/lib/supabase/server";
import { getUserSeraContext } from "@/lib/persona-context";
import { isAfterDark } from "@/lib/after-dark";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const chatBodySchema = z.object({
  message: z.string().trim().min(1).max(500),
  conversationHistory: z
    .array(
      z.object({
        role: z.enum(["user", "sera"]),
        content: z.string().trim().min(1).max(2_000),
      })
    )
    .max(20)
    .optional()
    .default([]),
  /** Default true — stream tokens as SSE for snappier UX. */
  stream: z.boolean().optional().default(true),
  afterDark: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parseResult = chatBodySchema.safeParse(json);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: "Invalid request", details: parseResult.error.flatten() },
        { status: 400 }
      );
    }
    const { message, conversationHistory, stream, afterDark } = parseResult.data;

    let userId: string | null = null;
    try {
      const auth = await getAuthContext();
      userId = auth.user?.id ?? null;
    } catch {
      userId = null;
    }

    const context = await getUserSeraContext(
      userId,
      typeof afterDark === "boolean" ? afterDark : isAfterDark()
    );

    if (!stream) {
      const reply = await chatWithSera(message, conversationHistory, context);
      return NextResponse.json({ success: true, reply });
    }

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        const send = (payload: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        };

        try {
          let full = "";
          const generator = streamChatWithSera(message, conversationHistory, context);
          let next = await generator.next();
          while (!next.done) {
            full += next.value;
            send({ type: "delta", text: next.value, reply: full });
            next = await generator.next();
          }
          const finalReply = (next.value as string) || full;
          send({ type: "done", reply: finalReply });
          controller.close();
        } catch (err) {
          console.error("[/api/sera/chat stream]", err);
          send({
            type: "error",
            error:
              err instanceof Error
                ? err.message
                : "Sera is thinking — please try again in a moment.",
          });
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    console.error("[/api/sera/chat]", err);
    return NextResponse.json(
      { success: false, error: "Sera is thinking — please try again in a moment." },
      { status: 500 }
    );
  }
}
