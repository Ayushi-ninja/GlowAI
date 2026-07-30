import { callSera, parseSeraJSON } from "@/lib/sera";

export interface SeraMessage {
  role: "user" | "assistant";
  content: string;
}

export interface SeraTextResponse {
  content: string;
}

export async function callSeraText({
  systemPrompt,
  messages,
  maxTokens,
  temperature = 0.3,
}: {
  systemPrompt: string;
  messages: SeraMessage[];
  maxTokens?: number;
  temperature?: number;
}): Promise<SeraTextResponse> {
  const userMessage = messages.map((m) => `${m.role}: ${m.content}`).join("\n");
  const content = await callSera(systemPrompt, userMessage, {
    max_tokens: maxTokens,
    temperature,
  });
  return { content };
}

export async function callSeraWithJSON<T>({
  systemPrompt,
  userMessage,
  maxTokens,
  temperature = 0.3,
}: {
  systemPrompt: string;
  userMessage: string;
  maxTokens?: number;
  temperature?: number;
}): Promise<T> {
  const raw = await callSera(systemPrompt, userMessage, {
    max_tokens: maxTokens,
    temperature,
    format: "json",
  });
  return parseSeraJSON<T>(raw);
}
