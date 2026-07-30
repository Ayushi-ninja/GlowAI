import type { NextRequest } from "next/server";
import { getClientIp, getTodayIST, hashIp } from "@/lib/client-ip";
import { getEnv } from "@/lib/env";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

type RpcResult = {
  allowed: boolean;
  scans: number;
  limit: number;
};

export async function consumeScannerCredit(
  req: NextRequest,
  opts: { userId?: string | null; isPro: boolean },
): Promise<
  | { ok: true; tier: "pro" | "anon" | "free"; scans: number; limit: number }
  | { ok: false; tier: "anon" | "free"; scans: number; limit: number }
> {
  if (opts.isPro) {
    return { ok: true, tier: "pro", scans: 0, limit: Number.POSITIVE_INFINITY };
  }

  const env = getEnv();
  const usageDate = getTodayIST();
  const supabase = getSupabaseAdmin();

  if (opts.userId) {
    const limit = env.SCANNER_AUTH_DAILY_LIMIT;
    const { data, error } = await supabase.rpc("try_scanner_scan", {
      p_usage_date: usageDate,
      p_subject_type: "user",
      p_subject_key: opts.userId,
      p_limit: limit,
    });
    if (error) throw error;
    const row = data as RpcResult;
    if (!row.allowed) {
      return { ok: false, tier: "free", scans: row.scans, limit: row.limit };
    }
    return { ok: true, tier: "free", scans: row.scans, limit: row.limit };
  }

  // ── Anonymous path: rate-limit by hashed IP ──────────────────────────────
  // SCANNER_IP_SALT must be set in production. getEnv() (called above) already
  // throws at app startup if the variable is missing in production, so reaching
  // this point without a salt in production should be impossible. The check
  // below is kept as defense-in-depth — if somehow the startup guard is bypassed
  // (e.g. env validation skipped in a custom build), we still hard-fail here
  // rather than silently storing reversible IP hashes in the database.
  //
  // Why a salt? The Supabase service-role key is a JWT whose first ~32 bytes are
  // always the same static header — using it as a salt makes the hashes trivially
  // reversible. A random, secret SCANNER_IP_SALT prevents rainbow-table attacks.
  const salt = env.SCANNER_IP_SALT;
  if (!salt) {
    if (process.env.NODE_ENV === "production") {
      // Defense-in-depth: throw at request time if startup guard was bypassed.
      // Primary validation lives in getEnv() → src/lib/env.ts.
      throw new Error(
        "[GlowAI] SCANNER_IP_SALT is not set in production.\n" +
          "Generate a secure value with: openssl rand -hex 32\n" +
          "Then set SCANNER_IP_SALT=<value> in your production environment.\n" +
          "See .env.example for details."
      );
    }
    // Dev-only fallback — clearly labelled so it cannot be confused with a real salt.
    // This path is intentionally insecure; it exists only to unblock local development.
    console.warn(
      "[GlowAI][dev] SCANNER_IP_SALT is not set. " +
        "Using an insecure placeholder salt for local development only. " +
        "Set SCANNER_IP_SALT before deploying (see .env.example)."
    );
  }
  const effectiveSalt = salt ?? "dev-only-salt-do-not-use-in-production";
  const ip = getClientIp(req);
  const ipHash = hashIp(ip, effectiveSalt);
  const limit = env.SCANNER_FREE_DAILY_LIMIT;
  const { data, error } = await supabase.rpc("try_scanner_scan", {
    p_usage_date: usageDate,
    p_subject_type: "ip",
    p_subject_key: ipHash,
    p_limit: limit,
  });
  if (error) throw error;
  const row = data as RpcResult;
  if (!row.allowed) {
    return { ok: false, tier: "anon", scans: row.scans, limit: row.limit };
  }
  return { ok: true, tier: "anon", scans: row.scans, limit: row.limit };
}
