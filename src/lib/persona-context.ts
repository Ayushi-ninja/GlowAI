import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { SeraCallContext } from "@/lib/sera";
import { isAfterDark } from "@/lib/after-dark";

/** Fetch persona for a user (service role) to enrich Sera calls. */
export async function getUserSeraContext(
  userId?: string | null,
  afterDarkOverride?: boolean
): Promise<SeraCallContext> {
  const afterDark =
    typeof afterDarkOverride === "boolean" ? afterDarkOverride : isAfterDark();

  if (!userId) return { persona: null, afterDark };

  try {
    const admin = getSupabaseAdmin();
    const { data } = await admin
      .from("profiles")
      .select("persona")
      .eq("id", userId)
      .maybeSingle();
    return { persona: data?.persona ?? null, afterDark };
  } catch {
    return { persona: null, afterDark };
  }
}
