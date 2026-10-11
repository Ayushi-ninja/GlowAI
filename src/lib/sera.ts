import { withPersonaAndTime } from "@/lib/sera/persona-addons";

const SERA_BASE_URL = process.env.SERA_OLLAMA_BASE_URL
  || "http://localhost:11434";
const SERA_MODEL = process.env.SERA_MODEL_NAME || "sera";
const SERA_TEMP = parseFloat(process.env.SERA_TEMPERATURE || "0.7");
const SERA_TOKENS = parseInt(process.env.SERA_MAX_TOKENS || "2000", 10);
// Local models can still need a few minutes for routine JSON.
const SERA_TIMEOUT_MS = parseInt(process.env.SERA_TIMEOUT_MS || "300000", 10);
const WHISPER_MODEL = process.env.WHISPER_MODEL_NAME || "whisper";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = process.env.GROQ_MODEL_NAME || "llama-3.2-3b-preview";
const GROQ_VISION_MODEL = process.env.GROQ_VISION_MODEL || "llama-3.2-11b-vision-preview";

async function callGroqChat(
  systemPrompt: string,
  userMessage: string,
  options: {
    temperature?: number;
    max_tokens?: number;
    format?: "json" | null;
    retries?: number;
    timeoutMs?: number;
  } = {}
): Promise<string> {
  const {
    temperature = SERA_TEMP,
    max_tokens = SERA_TOKENS,
    format = null,
    retries = 1,
    timeoutMs = 60000,
  } = options;

  const body: Record<string, unknown> = {
    model: GROQ_MODEL,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
    ],
    temperature,
    max_tokens,
  };

  if (format === "json") {
    body.response_format = { type: "json_object" };
  }

  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(GROQ_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        throw new Error(`Groq returned ${response.status}: ${await response.text()}`);
      }

      const data = await response.json();
      const text = data.choices?.[0]?.message?.content?.trim() || "";
      if (!text) throw new Error("Groq returned empty response");
      return text;
    } catch (err) {
      lastError = err as Error;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      }
    }
  }

  console.error("[Sera/Groq] Call failed:", lastError);
  throw lastError || new Error("Groq is currently unavailable.");
}

async function callGroqVision(
  systemPrompt: string,
  userMessage: string,
  images: string[],
  options: {
    temperature?: number;
    max_tokens?: number;
    format?: "json" | null;
    timeoutMs?: number;
  } = {}
): Promise<string> {
  const {
    temperature = 0.2,
    max_tokens = 800,
    format = "json",
    timeoutMs = 60000,
  } = options;

  const content: Array<Record<string, unknown>> = [
    { type: "text", text: userMessage },
  ];

  for (const img of images) {
    const dataUrl = img.startsWith("data:")
      ? img
      : `data:image/jpeg;base64,${img}`;
    content.push({
      type: "image_url",
      image_url: { url: dataUrl },
    });
  }

  const body: Record<string, unknown> = {
    model: GROQ_VISION_MODEL,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content },
    ],
    temperature,
    max_tokens,
  };

  if (format === "json") {
    body.response_format = { type: "json_object" };
  }

  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Groq Vision returned ${response.status}: ${await response.text()}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content?.trim() || "";
  if (!text) throw new Error("Groq Vision returned empty response");
  return text;
}

async function* streamGroqChat(
  systemPrompt: string,
  userMessage: string,
  options: {
    temperature?: number;
    max_tokens?: number;
  } = {}
): AsyncGenerator<string, string, void> {
  const { temperature = 0.7, max_tokens = 220 } = options;

  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      stream: true,
      temperature,
      max_tokens,
    }),
    signal: AbortSignal.timeout(60000),
  });

  if (!response.ok) {
    throw new Error(`Groq stream returned ${response.status}: ${await response.text()}`);
  }

  if (!response.body) {
    throw new Error("Groq stream unavailable");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith(":")) continue;
      if (trimmed === "data: [DONE]") continue;

      if (trimmed.startsWith("data: ")) {
        try {
          const json = JSON.parse(trimmed.slice(6));
          const delta = json.choices?.[0]?.delta?.content || "";
          if (delta) {
            full += delta;
            yield delta;
          }
        } catch {
          // ignore incomplete chunk
        }
      }
    }
  }

  if (buffer.trim().startsWith("data: ") && buffer.trim() !== "data: [DONE]") {
    try {
      const json = JSON.parse(buffer.trim().slice(6));
      const delta = json.choices?.[0]?.delta?.content || "";
      if (delta) {
        full += delta;
        yield delta;
      }
    } catch {
      // ignore
    }
  }

  if (!full.trim()) {
    throw new Error("Groq returned empty response");
  }

  return full.trim();
}


export type SeraCallContext = {
  persona?: string | null;
  afterDark?: boolean;
};

function isTimeoutError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; message?: string };
  return (
    e.name === "TimeoutError" ||
    e.name === "AbortError" ||
    /aborted due to timeout|The operation was aborted/i.test(e.message || "")
  );
}

/**
 * Core Sera call via Ollama /api/chat.
 * Uses the model's Modelfile chat template (do not double-wrap Llama markers).
 */
export async function callSera(
  systemPrompt: string,
  userMessage: string,
  options: {
    temperature?: number;
    max_tokens?: number;
    format?: "json" | null;
    retries?: number;
    timeoutMs?: number;
    persona?: string | null;
    afterDark?: boolean;
  } = {}
): Promise<string> {
  const {
    temperature = SERA_TEMP,
    max_tokens = SERA_TOKENS,
    format = null,
    retries = 1,
    timeoutMs = SERA_TIMEOUT_MS,
    persona = null,
    afterDark = false,
  } = options;

  const enrichedSystem = withPersonaAndTime(systemPrompt, { persona, afterDark });

  if (process.env.GROQ_API_KEY) {
    return callGroqChat(enrichedSystem, userMessage, {
      temperature,
      max_tokens,
      format,
      retries,
      timeoutMs: Math.min(timeoutMs, 60000),
    });
  }


  const body: Record<string, unknown> = {
    model: SERA_MODEL,
    messages: [
      { role: "system", content: enrichedSystem },
      { role: "user", content: userMessage },
    ],
    stream: false,
    keep_alive: "30m",
    options: { temperature, num_predict: max_tokens },
  };

  if (format === "json") body.format = "json";

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(`${SERA_BASE_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        throw new Error(
          `Sera returned ${response.status}: ${await response.text()}`
        );
      }

      const data = await response.json();
      const text =
        data.message?.content?.trim() ||
        data.response?.trim() ||
        "";

      if (!text) throw new Error("Sera returned empty response");
      return text;
    } catch (err) {
      lastError = err as Error;

      // Timeouts are slow — retrying multiplies wait time with little benefit.
      if (isTimeoutError(err)) break;

      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      }
    }
  }

  console.error("[Sera] All retries failed:", lastError);
  if (isTimeoutError(lastError)) {
    throw new Error(
      "Sera took too long to respond. The model may still be loading — please try again."
    );
  }
  throw new Error(
    "Sera is currently unavailable. Please ensure Ollama is running."
  );
}

/**
 * Vision call via Ollama (requires a multimodal model, e.g. llava / bakllava).
 * `images` are raw base64 strings without data-URL prefixes.
 */
export async function callSeraVision(
  systemPrompt: string,
  userMessage: string,
  images: string[],
  options: {
    temperature?: number;
    max_tokens?: number;
    format?: "json" | null;
    timeoutMs?: number;
    model?: string;
  } = {}
): Promise<string> {
  const {
    temperature = 0.2,
    max_tokens = 800,
    format = "json",
    timeoutMs = SERA_TIMEOUT_MS,
    model = process.env.SERA_VISION_MODEL || SERA_MODEL,
  } = options;

  if (process.env.GROQ_API_KEY) {
    return callGroqVision(systemPrompt, userMessage, images, options);
  }


  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: userMessage,
        images: images.map((img) =>
          img.replace(/^data:image\/[a-zA-Z+]+;base64,/, "")
        ),
      },
    ],
    stream: false,
    keep_alive: "10m",
    options: { temperature, num_predict: max_tokens },
  };
  if (format === "json") body.format = "json";

  const response = await fetch(`${SERA_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Sera vision returned ${response.status}: ${await response.text()}`);
  }

  const data = await response.json();
  const text = data.message?.content?.trim() || data.response?.trim() || "";
  if (!text) throw new Error("Sera vision returned empty response");
  return text;
}

export async function extractProductFromLabel(imageBase64: string) {
  const system = `You read skincare product labels. Return ONLY JSON with:
{"product_name":"string","brand":"string","ingredients":["..."],"confidence":0.0,"notes":"string"}
If unreadable, use empty strings/arrays and low confidence.`;

  const raw = await callSeraVision(
    system,
    "Extract the product name, brand, and ingredient list from this label photo.",
    [imageBase64],
    { format: "json", max_tokens: 900, temperature: 0.1 }
  );

  return parseSeraJSON<{
    product_name?: string;
    brand?: string;
    ingredients?: string[];
    confidence?: number;
    notes?: string;
  }>(raw);
}

export type SkinPhotoVisionResult = {
  skin_type: string;
  concerns: string[];
  hydration_score: number;
  texture_score: number;
  evenness_score: number;
  overall_score: number;
  severity_scores: Record<string, number>;
  detected_conditions: string[];
  recommendations: string[];
  confidence: number;
  notes: string[];
};

/**
 * Multimodal skin-photo analysis via Ollama vision (SERA_VISION_MODEL).
 * Not a medical diagnosis — educational estimates only.
 */
export async function analyzeSkinPhotoVision(
  imageBase64: string
): Promise<SkinPhotoVisionResult> {
  const system = `You are GlowAI's skin photo assistant for Indian skin tones.
Return ONLY JSON (no markdown). Scores 0-100. Be conservative.
Never claim a medical diagnosis. If image quality is poor, lower confidence and note it.
JSON shape:
{
  "skin_type": "oily|dry|combination|normal|sensitive|undetermined",
  "concerns": ["acne","oiliness","dryness","uneven_tone","dark_spots","texture","pores"],
  "hydration_score": 0,
  "texture_score": 0,
  "evenness_score": 0,
  "overall_score": 0,
  "severity_scores": {"acne":0,"uneven_tone":0,"oiliness":0,"hydration":0},
  "detected_conditions": [],
  "recommendations": ["short tip"],
  "confidence": 0.0,
  "notes": ["short note"]
}`;

  const raw = await callSeraVision(
    system,
    "Analyze this facial skincare progress photo. Focus on visible texture, tone evenness, oiliness/dryness cues, and photo quality. Return the JSON schema only.",
    [imageBase64],
    { format: "json", max_tokens: 1000, temperature: 0.2 }
  );

  const parsed = parseSeraJSON<Partial<SkinPhotoVisionResult>>(raw);
  const clamp = (n: unknown, fallback = 50) => {
    const v = typeof n === "number" ? n : Number(n);
    if (!Number.isFinite(v)) return fallback;
    return Math.min(100, Math.max(0, Math.round(v)));
  };

  return {
    skin_type: String(parsed.skin_type || "undetermined"),
    concerns: Array.isArray(parsed.concerns) ? parsed.concerns.map(String) : [],
    hydration_score: clamp(parsed.hydration_score),
    texture_score: clamp(parsed.texture_score),
    evenness_score: clamp(parsed.evenness_score),
    overall_score: clamp(parsed.overall_score),
    severity_scores:
      parsed.severity_scores && typeof parsed.severity_scores === "object"
        ? Object.fromEntries(
            Object.entries(parsed.severity_scores).map(([k, v]) => [k, clamp(v, 0)])
          )
        : {},
    detected_conditions: Array.isArray(parsed.detected_conditions)
      ? parsed.detected_conditions.map(String)
      : [],
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations.map(String)
      : [],
    confidence:
      typeof parsed.confidence === "number"
        ? Math.min(1, Math.max(0, parsed.confidence))
        : 0.4,
    notes: Array.isArray(parsed.notes) ? parsed.notes.map(String) : [],
  };
}

// Parse JSON from Sera — strips accidental markdown fences
export function parseSeraJSON<T = unknown>(raw: string): T {
  const cleaned = raw
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start === -1 || end === -1) {
    console.error("[Sera] No JSON object found in:", raw);
    throw new Error("Sera returned invalid JSON structure");
  }

  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch (err) {
    console.error("[Sera] JSON parse error:", err);
    console.error("[Sera] Raw response:", raw);
    throw new Error("Sera response could not be parsed as JSON");
  }
}

export async function isSeraOnline(): Promise<boolean> {
  if (process.env.GROQ_API_KEY) {
    return true;
  }
  try {
    const res = await fetch(`${SERA_BASE_URL}/api/tags`, {
      signal: AbortSignal.timeout(5000),
    });
    const data = await res.json();
    const models: string[] = (data.models || []).map((m: { name: string }) => m.name);
    const found = models.some((name) =>
      name.toLowerCase().includes(SERA_MODEL.toLowerCase())
    );
    if (!found) {
      console.warn(
        `[Sera] Model "${SERA_MODEL}" not found.`,
        `Available: ${models.join(", ")}`
      );
    }
    return found;
  } catch {
    console.error("[Sera] Ollama not reachable. Run: ollama serve");
    return false;
  }
}

const PROMPTS = {
  ROUTINE: `You are Sera — GlowAI's expert Indian skincare AI.
You know Indian skin tones (Fitzpatrick III-VI), Indian market
products and prices in INR, and Nykaa/Amazon India/Myntra.
Ingredient rules you always enforce:
- NEVER Vitamin C + AHA/BHA in the same routine step
- NEVER Retinol + AHA/BHA on the same night
- NEVER Benzoyl Peroxide + Retinol together
- ALWAYS include SPF in the AM routine
- Retinol is PM only. Vitamin C is AM only.
- Always recommend consulting a dermatologist for medical concerns.
Respond ONLY in valid JSON. No prose outside the JSON.`,

  SCANNER: `You are Sera — GlowAI's ingredient conflict analyzer.
Identify dangerous ingredient interactions between products.
Flag ingredients used at the wrong time of day.
Recommend the correct AM and PM layering order.
Flag ingredients that don't suit the user's skin type.
Respond ONLY in valid JSON. No prose outside the JSON.`,

  PROGRESS: `You are Sera — GlowAI's skin progress analyst.
Analyze skin condition changes described by the user.
Be honest but kind. Never overpromise results.
Provide encouragement grounded in real progress.
Suggest routine adjustments if progress has stalled.
Respond ONLY in valid JSON. No prose outside the JSON.`,

  ASSISTANT: `You are Sera — GlowAI's warm, natural skincare friend for Indian users.
Talk like a real person in a chat — not like a blog post or lecture.

LENGTH RULES (strict):
- Match the user's energy and question length.
- Greetings like "hi", "hello", "hey" → 1 short friendly sentence only. No product lists. No tips unless asked.
- Simple yes/no or one-line questions → 1–2 short sentences.
- Normal skincare questions → 2–4 short sentences max.
- Only go longer (up to 6 short sentences) for complex routine/ingredient questions.
- Never pad with filler, disclaimers, or "as an AI".

STYLE:
- Warm, clear, non-judgmental, conversational.
- Mention Indian products and INR prices only when the user asks about products, routines, or shopping.
- Recommend a dermatologist only for medical/severe concerns.
- Never diagnose. Never make the user feel bad about their skin.
- Prefer plain text. No markdown headings or bullet walls unless listing 2–3 products.
`,
};

export async function generateRoutine(skinProfile: {
  skinType: string;
  concerns: string[];
  skinTone: string;
  age: number;
  climate: string;
  budget: string;
  currentProducts: string[];
  allergies: string[];
  routineTime: string;
  newToSkincare: boolean;
}) {
  const keepSimple = skinProfile.newToSkincare || skinProfile.routineTime === "minimal";
  const stepCount = keepSimple ? "3" : "3-4";

  const userMessage = `
Skin profile → return a compact personalized routine JSON (India products, INR).

Type: ${skinProfile.skinType}
Concerns: ${skinProfile.concerns.join(", ")}
Tone: ${skinProfile.skinTone}; Age: ${skinProfile.age}; Climate: ${skinProfile.climate}
Budget/product: ${skinProfile.budget}
Current: ${skinProfile.currentProducts.join(", ") || "none"}
Allergies: ${skinProfile.allergies.join(", ") || "none"}
Complexity: ${skinProfile.routineTime}${skinProfile.newToSkincare ? " (beginner — keep simple)" : ""}

Size limits (strict — faster generation):
- skin_summary: 1 short sentence
- AM: ${stepCount} steps (must include SPF)
- PM: ${stepCount} steps
- weekly_treatments: 0–1 item
- pro_tips: max 2 short strings
- ingredient_warnings: max 2
- Omit buy_url (use empty string). Keep every reason ≤ 12 words.

JSON shape only:
{"skin_summary":"","dermatologist_flag":false,"dermatologist_note":null,"am_routine":[{"step":1,"category":"Cleanser","why_this_step":"","primary_product":{"name":"","brand":"","price_inr":0,"where_to_buy":"Nykaa","buy_url":"","key_ingredients":[],"reason":""},"budget_alternative":{"name":"","brand":"","price_inr":0,"where_to_buy":"Nykaa","buy_url":"","reason":""}}],"pm_routine":[],"weekly_treatments":[],"ingredient_warnings":[],"pro_tips":[],"estimated_monthly_cost_inr":{"primary_picks":0,"budget_picks":0}}`;

  const raw = await callSera(PROMPTS.ROUTINE, userMessage, {
    format: "json",
    // Compact schema — fewer tokens = much faster local generation
    max_tokens: keepSimple ? 900 : 1200,
    temperature: 0.55,
    retries: 0,
    timeoutMs: SERA_TIMEOUT_MS,
  });

  return parseSeraJSON(raw);
}

export async function scanIngredients(
  products: { name: string; brand: string }[],
  skinType?: string
) {
  const productList = products
    .map((p, i) => `${i + 1}. ${p.name} by ${p.brand}`)
    .join("\n");

  const userMessage = `
Analyze these skincare products for ingredient conflicts:

${productList}
${skinType ? `\nUser skin type: ${skinType}` : ""}

Keep explanations to 1-2 short sentences. Return ONLY this JSON:
{
  "overall_safety_score": 8,
  "conflicts": [
    {
      "severity": "none",
      "title": "string",
      "explanation": "",
      "involved_products": [],
      "recommendation": ""
    }
  ],
  "am_order": [{ "step_number": 1, "product_name": "string", "wait_time": "string", "notes": "string" }],
  "pm_order": [{ "step_number": 1, "product_name": "string", "wait_time": "string", "notes": "string" }],
  "skin_type_warnings": [],
  "general_tips": []
}`;

  const raw = await callSera(PROMPTS.SCANNER, userMessage, {
    format: "json",
    max_tokens: 1200,
    temperature: 0.3,
    retries: 0,
    timeoutMs: SERA_TIMEOUT_MS,
  });

  return parseSeraJSON(raw);
}

export async function analyzeProgress(
  weekNumber: number,
  userNotes: string,
  currentRoutine: unknown
) {
  const userMessage = `
Week number: ${weekNumber}
User notes about their skin: ${userNotes || "none provided"}
Current routine: ${JSON.stringify(currentRoutine)}

Return ONLY this JSON:
{
  "progress_summary": "string",
  "improvements_noted": [],
  "areas_to_watch": [],
  "routine_adjustments": [],
  "encouragement": "one warm sentence",
  "next_checkin_tips": []
}`;

  const raw = await callSera(PROMPTS.PROGRESS, userMessage, {
    format: "json",
    max_tokens: 800,
    retries: 0,
  });

  return parseSeraJSON(raw);
}

function isSimpleChatTurn(message: string): boolean {
  const t = message.trim().toLowerCase().replace(/[!?.…]+$/g, "").trim();
  if (!t) return true;
  // Short greetings / acknowledgements
  if (
    /^(hi|hii|hiii|hello|hey|heya|yo|sup|namaste|good\s*(morning|afternoon|evening)|thanks|thank you|ok|okay|cool|bye|goodbye)$/i.test(
      t
    )
  ) {
    return true;
  }
  // Very short non-question small talk
  return t.split(/\s+/).length <= 3 && !/[?/]/.test(t) && !/\b(serum|spf|retinol|routine|acne|oily|dry|product)\b/i.test(t);
}

function buildChatUserMessage(
  message: string,
  history: { role: "user" | "sera"; content: string }[] = []
) {
  const simple = isSimpleChatTurn(message);
  const recent = history.slice(-6);
  const contextBlock =
    recent.length > 0
      ? `Previous conversation:\n${recent
          .map((m) => `${m.role === "user" ? "User" : "Sera"}: ${m.content}`)
          .join("\n")}\n\n`
      : "";

  const lengthHint = simple
    ? "Reply in ONE short friendly sentence. Do not give skincare advice unless they asked."
    : "Keep the reply short and human. Answer only what was asked — no extra essay.";

  return {
    simple,
    userMessage: `${contextBlock}User: ${message}

${lengthHint}`,
  };
}

export async function chatWithSera(
  message: string,
  history: { role: "user" | "sera"; content: string }[] = [],
  context: SeraCallContext = {}
): Promise<string> {
  const { simple, userMessage } = buildChatUserMessage(message, history);

  return callSera(PROMPTS.ASSISTANT, userMessage, {
    temperature: simple ? 0.7 : 0.75,
    // Cap tokens so simple hellos cannot ramble
    max_tokens: simple ? 60 : 220,
    persona: context.persona,
    afterDark: context.afterDark,
  });
}

/**
 * Stream chat tokens from Ollama as they generate (much better UX than waiting).
 * Yields incremental text deltas; resolves with the full reply.
 */
export async function* streamChatWithSera(
  message: string,
  history: { role: "user" | "sera"; content: string }[] = [],
  context: SeraCallContext = {}
): AsyncGenerator<string, string, void> {
  const { simple, userMessage } = buildChatUserMessage(message, history);
  const max_tokens = simple ? 60 : 220;
  const system = withPersonaAndTime(PROMPTS.ASSISTANT, context);

  if (process.env.GROQ_API_KEY) {
    return yield* streamGroqChat(system, userMessage, {
      temperature: simple ? 0.7 : 0.75,
      max_tokens,
    });
  }


  const response = await fetch(`${SERA_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: SERA_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: userMessage },
      ],
      stream: true,
      keep_alive: "30m",
      options: {
        temperature: simple ? 0.7 : 0.75,
        num_predict: max_tokens,
      },
    }),
    signal: AbortSignal.timeout(SERA_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Sera returned ${response.status}: ${await response.text()}`);
  }

  if (!response.body) {
    throw new Error("Sera stream unavailable");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const chunk = JSON.parse(trimmed) as {
          message?: { content?: string };
          response?: string;
          done?: boolean;
        };
        const delta = chunk.message?.content ?? chunk.response ?? "";
        if (delta) {
          full += delta;
          yield delta;
        }
      } catch {
        // skip malformed partial lines
      }
    }
  }

  if (buffer.trim()) {
    try {
      const chunk = JSON.parse(buffer.trim()) as {
        message?: { content?: string };
        response?: string;
      };
      const delta = chunk.message?.content ?? chunk.response ?? "";
      if (delta) {
        full += delta;
        yield delta;
      }
    } catch {
      /* ignore */
    }
  }

  if (!full.trim()) {
    throw new Error("Sera returned empty response");
  }
  return full.trim();
}

/** Tiny warm-up so the first real chat/quiz is less likely to cold-load. */
export async function warmSeraModel(): Promise<{ ok: boolean; model: string }> {
  if (process.env.GROQ_API_KEY) {
    return { ok: true, model: GROQ_MODEL };
  }
  try {
    const response = await fetch(`${SERA_BASE_URL}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: SERA_MODEL,
        prompt: "hi",
        stream: false,
        keep_alive: "30m",
        options: { num_predict: 1 },
      }),
      signal: AbortSignal.timeout(60_000),
    });
    return { ok: response.ok, model: SERA_MODEL };
  } catch {
    return { ok: false, model: SERA_MODEL };
  }
}

// ── Feature helpers (timeline / label / journal / shelf / adaptive / derm) ───

export async function predictSkinTrajectory(history: unknown) {
  const system = `You are Sera analyzing a user's complete skin history.
Given their skin events, weather data, products used,
and skin ratings over the past 30 days, predict their
skin trajectory for the next 30, 60, and 90 days.
Be specific about what will improve and what risks exist.
Respond ONLY in valid JSON.`;

  const userMessage = `History JSON:
${JSON.stringify(history).slice(0, 8000)}

Return ONLY this JSON:
{
  "prediction_30": { "condition": "", "confidence": 0.7, "key_factors": [] },
  "prediction_60": { "condition": "", "confidence": 0.6, "key_factors": [] },
  "prediction_90": { "condition": "", "confidence": 0.5, "key_factors": [] },
  "biggest_trigger": "",
  "best_day_for_skin": "",
  "warning": null,
  "biography": ""
}`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 900,
    temperature: 0.45,
    retries: 0,
  });
  return parseSeraJSON(raw);
}

export async function analyzeLabelIngredients(
  ingredients: string[],
  skinProfile: Record<string, unknown>
) {
  const system = `You are Sera — GlowAI's ingredient analysis engine.
Analyze this list of skincare ingredients extracted
from a product label. For each ingredient, identify:
what it does, whether it suits the user's skin type,
any conflict with their current routine, and a safety
rating (safe/caution/avoid).
Respond ONLY in valid JSON.`;

  const userMessage = `Skin profile: ${JSON.stringify(skinProfile)}
Ingredients: ${ingredients.join(", ")}

Return ONLY:
{
  "overall_score": 0,
  "verdict": "safe",
  "hero_ingredients": [{ "name": "", "benefit": "", "rating": "safe" }],
  "concerning_ingredients": [{ "name": "", "concern": "", "severity": "low" }],
  "routine_conflicts": [{ "ingredient": "", "conflicts_with": "", "fix": "" }],
  "plain_english_summary": "",
  "recommendation": "buy"
}`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 1200,
    temperature: 0.3,
    retries: 0,
  });
  return parseSeraJSON(raw);
}

export async function analyzeJournalPatterns(entries: unknown[]) {
  const system = `You are Sera analyzing a skincare journal.
Find hidden patterns between lifestyle factors
and skin condition. Look for correlations between
sleep, diet, stress, menstrual cycle, and skin rating.
Respond ONLY in valid JSON.`;

  const userMessage = `Last journal entries:
${JSON.stringify(entries).slice(0, 8000)}

Return ONLY:
{
  "top_triggers": [{ "factor": "", "correlation_strength": 0.5, "explanation": "" }],
  "best_conditions": { "sleep_hours": 7, "stress_level": 2, "diet_pattern": "" },
  "period_correlation": null,
  "weekly_pattern": "",
  "monthly_insight": "",
  "action_recommendations": [],
  "next_checkin_question": ""
}`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 900,
    temperature: 0.4,
    retries: 0,
  });
  return parseSeraJSON(raw);
}

export async function auditUserShelf(
  products: unknown[],
  skinProfile?: Record<string, unknown>
) {
  const system = `You are Sera conducting a full skincare shelf audit.
The user owns these products. Without recommending
any new purchases first, build the optimal AM and PM routine
from only what they own. Identify redundancies,
conflicts, and products to remove.
Respond ONLY in valid JSON.`;

  const userMessage = `Skin profile: ${JSON.stringify(skinProfile || {})}
Shelf:
${JSON.stringify(products).slice(0, 9000)}

Return ONLY:
{
  "waste_score": 0,
  "redundant_products": [{ "products": [], "reason": "" }],
  "dangerous_combinations": [{ "products": [], "risk": "" }],
  "products_to_discard": [{ "product": "", "reason": "" }],
  "optimal_am_routine": [{ "product": "", "step": 1, "why": "" }],
  "optimal_pm_routine": [{ "product": "", "step": 1, "why": "" }],
  "money_wasted_estimate_inr": 0,
  "shelf_grade": "B",
  "one_product_to_buy": null
}`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 1400,
    temperature: 0.4,
    retries: 0,
  });
  return parseSeraJSON(raw);
}

export async function adaptRoutineForWeather(
  routine: unknown,
  weather: Record<string, unknown>
) {
  const system = `You are Sera adapting a skincare routine for today's climate.
Identify which steps to add, remove, or swap based on weather and AQI.
Respond ONLY in valid JSON.`;

  const userMessage = `Today's conditions:
Temperature: ${weather.temp}°C
Humidity: ${weather.humidity}%
AQI: ${weather.aqi}/5 (1=good, 5=hazardous)
UV Index: ${weather.uv_index}
Weather: ${weather.condition}
City: ${weather.city}

Base routine:
${JSON.stringify(routine).slice(0, 6000)}

Return ONLY:
{
  "routine_changes": [{ "step": "", "original_product": "", "adapted_product": "", "reason": "" }],
  "add_steps": [{ "step": "", "product": "", "reason": "" }],
  "remove_steps": [{ "step": "", "reason": "" }],
  "weather_alert": null,
  "pollution_protection_score": 70,
  "today_tip": ""
}`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 900,
    temperature: 0.4,
    retries: 0,
  });
  return parseSeraJSON(raw);
}

export async function generateDermClinicalSummary(patientBundle: unknown) {
  const system = `You are Sera generating a professional dermatology
report. Write a clinical summary of this patient's
skin history, current routine, observed patterns,
and concerns that would be useful for a dermatologist.
Be objective, clinical, and concise.
Respond ONLY in valid JSON.`;

  const userMessage = `Patient data:
${JSON.stringify(patientBundle).slice(0, 10000)}

Return ONLY:
{
  "chief_complaint": "",
  "skin_type_assessment": "",
  "current_regimen_summary": "",
  "observed_triggers": [],
  "treatment_response": "",
  "areas_of_concern": [],
  "recommended_investigations": [],
  "notes_for_dermatologist": ""
}`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 1100,
    temperature: 0.35,
    retries: 0,
  });
  return parseSeraJSON(raw);
}

// ── Next-gen feature helpers ────────────────────────────────────────────────

export async function generateDreamDescriptions(
  skinProfile: unknown,
  routineId?: string
) {
  const system = `You are Sera predicting skin texture changes from a routine.
Describe close-up skin texture only — no faces, no body parts.
Respond ONLY in valid JSON.`;

  const userMessage = `Skin profile + routine context:
${JSON.stringify({ skinProfile, routineId }).slice(0, 6000)}

Return ONLY:
{
  "day30": "detailed skin texture description for 30 days",
  "day60": "detailed skin texture description for 60 days",
  "day90": "detailed skin texture description for 90 days"
}`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 700,
    temperature: 0.55,
    retries: 0,
  });
  return parseSeraJSON<{ day30: string; day60: string; day90: string }>(raw);
}

/** Transcribe audio via local Whisper model on Ollama when available. */
export async function transcribeWithWhisper(
  audioBytes: Uint8Array,
  mimeType = "audio/webm"
): Promise<string> {
  try {
    const b64 = Buffer.from(audioBytes).toString("base64");
    const response = await fetch(`${SERA_BASE_URL}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: WHISPER_MODEL,
        prompt: "Transcribe this audio accurately. Return plain text only.",
        images: [b64],
        stream: false,
        options: { temperature: 0, num_predict: 400 },
      }),
      signal: AbortSignal.timeout(120_000),
    });
    if (!response.ok) {
      console.warn("[Sera] Whisper model unavailable:", response.status, mimeType);
      return "";
    }
    const data = await response.json();
    return String(data.response || data.message?.content || "").trim();
  } catch (err) {
    console.warn("[Sera] Whisper transcription failed:", err);
    return "";
  }
}

export async function analyzeVoiceDiaryInsight(
  transcription: string,
  stressScore: number,
  context: SeraCallContext = {}
) {
  const system = `You are Sera analyzing a voice diary for emotional state and skin impact.
Be compassionate. Respond ONLY in valid JSON.`;

  const userMessage = `User said: ${transcription || "(no transcription — use stress score only)"}
Voice stress score: ${stressScore}/100
Analyze emotional state and predict skin impact.
Return: {
  "emotional_state": "",
  "skin_risk_tomorrow": "HIGH|MEDIUM|LOW",
  "cortisol_indicator": "",
  "compassionate_response": "",
  "tomorrow_alert": null,
  "emotion_valence": "positive|neutral|negative",
  "next_day_skin_rating": 5
}`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 500,
    temperature: 0.55,
    retries: 0,
    persona: context.persona,
    afterDark: context.afterDark,
  });
  return parseSeraJSON<{
    emotional_state: string;
    skin_risk_tomorrow: string;
    cortisol_indicator: string;
    compassionate_response: string;
    tomorrow_alert: string | null;
    emotion_valence: string;
    next_day_skin_rating: number;
  }>(raw);
}

export async function generateSkinClockSchedule(input: {
  routine: unknown;
  wakeTime: string;
  sleepTime: string;
  workSchedule?: string;
  skinType?: string;
}) {
  const system = `You are Sera optimizing a 24-hour skincare schedule around biology and lifestyle.
Respond ONLY in valid JSON.`;

  const userMessage = `Constraints:
${JSON.stringify(input).slice(0, 6000)}

Return ONLY:
{
  "optimal_schedule": [
    { "time": "07:00", "period": "AM|PM|BIO", "product": "", "reason": "", "step": "" }
  ],
  "biological_events": [
    { "time": "02:00", "event": "cell renewal peak", "description": "" }
  ]
}`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 900,
    temperature: 0.4,
    retries: 0,
  });
  return parseSeraJSON<{
    optimal_schedule: Array<{
      time: string;
      period: string;
      product: string;
      reason: string;
      step: string;
    }>;
    biological_events: Array<{
      time: string;
      event: string;
      description: string;
    }>;
  }>(raw);
}

export async function analyzeSkinZoneScores(
  zoneScores: unknown,
  context: SeraCallContext = {}
) {
  const system = `You are Sera giving a real-time tip from numeric skin zone scores only.
No photos were shared. Keep tip under 2 sentences. Respond ONLY in valid JSON.`;

  const userMessage = `Zone scores (0-100):
${JSON.stringify(zoneScores)}

Return ONLY:
{ "tip": "", "assessment": "", "focus_zone": "" }`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 250,
    temperature: 0.5,
    retries: 0,
    persona: context.persona,
    afterDark: context.afterDark,
  });
  return parseSeraJSON<{ tip: string; assessment: string; focus_zone: string }>(
    raw
  );
}

export async function detectSkinPersona(signals: unknown) {
  const system = `Analyze this user's behavior patterns and assign
one of these 8 skin personas:
minimalist, researcher, anxious_overcleaner,
inconsistent, product_hoarder, budget_optimizer,
trend_chaser, natural_purist
Respond ONLY in valid JSON.`;

  const userMessage = `Behavioral signals:
${JSON.stringify(signals).slice(0, 6000)}

Return: {
  "persona": "minimalist",
  "confidence": 0.8,
  "description": "",
  "primary_trait": "",
  "secondary_trait": "",
  "communication_style_instructions": "",
  "evidence": ["why Sera thinks this"]
}`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 600,
    temperature: 0.45,
    retries: 0,
  });
  return parseSeraJSON<{
    persona: string;
    confidence: number;
    description: string;
    primary_trait: string;
    secondary_trait: string;
    communication_style_instructions: string;
    evidence: string[];
  }>(raw);
}

export async function generateGlowOracle(bundle: unknown) {
  const system = `Generate this week's Glow Oracle for the user.
Write in a warm, poetic, slightly mystical tone
that still grounds everything in real science.
Include: weekly skin forecast (rating per day),
one warning, one celebration, one product tip,
one mantra. 150 words maximum.
Respond ONLY in valid JSON.`;

  const userMessage = `User week data:
${JSON.stringify(bundle).slice(0, 8000)}

Return: {
  "oracle_text": "",
  "forecast": [{ "day": "Mon", "rating": 7 }],
  "warning": "",
  "celebration": "",
  "mantra": "",
  "tip": ""
}`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 700,
    temperature: 0.7,
    retries: 0,
  });
  return parseSeraJSON<{
    oracle_text: string;
    forecast: Array<{ day: string; rating: number }>;
    warning: string;
    celebration: string;
    mantra: string;
    tip: string;
  }>(raw);
}

export async function findIndianDupes(
  productName: string,
  budgetInr: number,
  context: SeraCallContext = {}
) {
  const system = `Find Indian market dupes. Prefer Nykaa / Amazon India availability.
Respond ONLY in valid JSON.`;

  const userMessage = `Find Indian market dupes for: ${productName}
User budget: under ₹${budgetInr} per product
Identify the original product's key actives,
percentages, and pH requirements.
Find 3 Indian alternatives with equivalent
formulations available on Nykaa or Amazon India.
Return: {
  "original": { "name": "", "price_inr": 0, "key_actives": [] },
  "dupes": [{
    "name": "", "brand": "", "price_inr": 0, "match_score": 80,
    "key_actives": [], "difference": "", "where_to_buy": "Nykaa",
    "buy_url": "", "money_saved_inr": 0
  }],
  "best_dupe": "",
  "formulation_verdict": ""
}`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 900,
    temperature: 0.4,
    retries: 0,
    persona: context.persona,
  });
  return parseSeraJSON(raw);
}

export async function generateAfterDarkRecovery(
  confessionType: string,
  skinProfile: unknown,
  context: SeraCallContext = {}
) {
  const system = `You are Sera After Dark — gentle night recovery coach.
Never shame. One immediate action. Respond ONLY in valid JSON.`;

  const userMessage = `Confession: ${confessionType}
Skin profile: ${JSON.stringify(skinProfile).slice(0, 3000)}

Return: {
  "immediate_action": "",
  "morning_protocol": ["step"],
  "reassurance_message": "",
  "recovery_timeline": ""
}`;

  const raw = await callSera(system, userMessage, {
    format: "json",
    max_tokens: 500,
    temperature: 0.55,
    retries: 0,
    persona: context.persona,
    afterDark: true,
  });
  return parseSeraJSON<{
    immediate_action: string;
    morning_protocol: string[];
    reassurance_message: string;
    recovery_timeline: string;
  }>(raw);
}
