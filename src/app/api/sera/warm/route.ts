import { NextResponse } from "next/server";
import { warmSeraModel } from "@/lib/sera";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Preload the Sera model into Ollama so the next chat/quiz is faster. */
export async function POST() {
  const result = await warmSeraModel();
  return NextResponse.json({
    success: result.ok,
    model: result.model,
    message: result.ok
      ? "Sera is warm and ready."
      : "Could not warm Sera — is Ollama running?",
  });
}

export async function GET() {
  return POST();
}
