import { z } from "zod";

// ── Required env vars ──────────────────────────────────────────────
// Missing any of these throws at module-load time (startup), not at
// request time — giving you a clean error message rather than a
// cryptic runtime crash mid-request.
const requiredEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(10, "NEXT_PUBLIC_SUPABASE_ANON_KEY must be set"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(10, "SUPABASE_SERVICE_ROLE_KEY must be set"),
});

// ── Optional / runtime-configured vars ────────────────────────────
const optionalEnvSchema = z.object({
  SERA_OLLAMA_BASE_URL: z.string().url().default("http://localhost:11434"),
  SERA_MODEL_NAME: z.string().default("sera"),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL_NAME: z.string().default("llama-3.2-3b-preview"),
  GROQ_VISION_MODEL: z.string().default("llama-3.2-11b-vision-preview"),
  SERA_MAX_TOKENS: z.coerce.number().int().min(64).max(4096).default(2000),
  SERA_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.7),
  NYKAA_AFFILIATE_TAG: z.string().optional(),
  AMAZON_AFFILIATE_TAG: z.string().optional(),
  MYNTRA_AFFILIATE_TAG: z.string().optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  NEXT_PUBLIC_PRO_PRICE_MONTHLY: z.coerce.number().default(199),
  NEXT_PUBLIC_PRO_PRICE_ANNUAL: z.coerce.number().default(1499),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  SCANNER_FREE_DAILY_LIMIT: z.coerce.number().int().min(0).max(100).default(3),
  SCANNER_AUTH_DAILY_LIMIT: z.coerce.number().int().min(0).max(100).default(5),
  // SCANNER_IP_SALT is required in production — warn loudly if missing.
  // Empty/placeholder values are treated as unset so local .env copies don't crash.
  SCANNER_IP_SALT: z
    .string()
    .optional()
    .transform((v) => (v && v.trim().length >= 32 ? v.trim() : undefined)),
  NEXT_PUBLIC_POSTHOG_KEY: z.string().optional(),
  NEXT_PUBLIC_POSTHOG_HOST: z.string().url().optional(),
});

const envSchema = requiredEnvSchema.merge(optionalEnvSchema);
export type Env = z.infer<typeof envSchema>;

// ── Singleton with startup validation ─────────────────────────────
let _env: Env | null = null;

export function getEnv(): Env {
  if (_env) return _env;

  // Validate required vars — throw with a descriptive message at startup
  const requiredResult = requiredEnvSchema.safeParse(process.env);
  if (!requiredResult.success) {
    const missing = requiredResult.error.issues
      .map((i) => `  • ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(
      `GlowAI: Missing required environment variables:\n${missing}\n\nCopy .env.example to .env.local and fill in all required values.`,
    );
  }

  // Parse the full schema (required + optional)
  const full = envSchema.parse(process.env);

  // ── SCANNER_IP_SALT startup guard ────────────────────────────────────────────
  // SCANNER_IP_SALT is used to HMAC-hash client IP addresses before they are
  // stored in the scanner rate-limit table. Without a secret salt an attacker
  // who obtains a DB dump can reverse stored hashes via a rainbow table, directly
  // exposing real user IP addresses. This check throws at startup (module-load
  // time) so the app never silently de-anonymises users in production.
  //
  // Generate a secure value with:  openssl rand -hex 32
  // Then add to your production environment: SCANNER_IP_SALT=<generated_value>
  if (process.env.NODE_ENV === "production" && !full.SCANNER_IP_SALT) {
    throw new Error(
      "[GlowAI] SCANNER_IP_SALT is not set in production.\n\n" +
      "This variable is REQUIRED to protect user privacy (IP address anonymisation).\n" +
      "It salts the HMAC hash of client IPs stored in the scanner rate-limit table.\n" +
      "Without it, stored hashes can be reversed to expose real IP addresses.\n\n" +
      "Generate a secure value:\n" +
      "  openssl rand -hex 32\n\n" +
      "Then add it to your production environment:\n" +
      "  SCANNER_IP_SALT=<your_generated_value>\n\n" +
      "See .env.example for all required and optional environment variables.",
    );
  }

  _env = full;
  return _env;
}
