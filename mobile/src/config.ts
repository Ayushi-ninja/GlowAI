/**
 * Point this at your Next.js API (local IP for device testing).
 * Example Android emulator: http://10.0.2.2:3000
 * Example physical device: http://192.168.1.10:3000
 */
export const API_BASE_URL =
  process.env.API_BASE_URL || "http://localhost:3000";

/** Web GlowAI origin for deep links (Pro upgrade, help). */
export const WEB_APP_URL =
  process.env.WEB_APP_URL || process.env.API_BASE_URL || "http://localhost:3000";

export const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";

export const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";
