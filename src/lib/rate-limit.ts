import { createClient } from "@/lib/supabase/server";

export async function checkScannerLimit(
  userId: string | null,
  ip: string
): Promise<{ allowed: boolean; remaining: number; isPro: boolean }> {
  const supabase = createClient();
  const FREE_LIMIT = parseInt(
    process.env.SCANNER_FREE_DAILY_LIMIT || "3"
  );
  const AUTH_LIMIT = parseInt(
    process.env.SCANNER_AUTH_DAILY_LIMIT || "5"
  );

  if (userId) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_pro, scanner_scans_today, scanner_last_reset")
      .eq("id", userId)
      .single();

    if (profile?.is_pro) {
      return { allowed: true, remaining: 999, isPro: true };
    }

    const today = new Date().toISOString().split("T")[0];
    const isNewDay = profile?.scanner_last_reset !== today;
    const scans = isNewDay ? 0 : (profile?.scanner_scans_today || 0);

    if (scans >= AUTH_LIMIT) {
      return { allowed: false, remaining: 0, isPro: false };
    }

    await supabase
      .from("profiles")
      .update({ scanner_scans_today: scans + 1, scanner_last_reset: today })
      .eq("id", userId);

    return {
      allowed: true,
      remaining: AUTH_LIMIT - scans - 1,
      isPro: false,
    };
  }

  // Anonymous — rate limit by IP
  const today = new Date().toISOString().split("T")[0];
  const { count } = await supabase
    .from("scanner_usage")
    .select("*", { count: "exact", head: true })
    .eq("ip_address", ip)
    .gte("scanned_at", `${today}T00:00:00`);

  if ((count || 0) >= FREE_LIMIT) {
    return { allowed: false, remaining: 0, isPro: false };
  }

  return {
    allowed: true,
    remaining: FREE_LIMIT - (count || 0) - 1,
    isPro: false,
  };
}
