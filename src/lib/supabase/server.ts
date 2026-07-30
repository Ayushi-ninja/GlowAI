import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { getEnv } from "@/lib/env";

export function createSupabaseServerClient() {
  const cookieStore = cookies();
  const env = getEnv();
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }

  return createServerClient(url, anon, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        try {
          cookieStore.set({ name, value, ...options });
        } catch {
          // Server Component render — ignore
        }
      },
      remove(name: string, options: CookieOptions) {
        try {
          cookieStore.set({ name, value: "", ...options });
        } catch {
          // Server Component render — ignore
        }
      },
    },
  });
}

export function createClient() {
  return createSupabaseServerClient();
}

function createBearerClient(jwt: string) {
  const env = getEnv();
  return createSupabaseJsClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Resolve the current user from cookies (web) or Authorization: Bearer (mobile).
 * Returns a Supabase client that carries the right auth for RLS.
 */
export async function getAuthContext() {
  const cookieClient = createClient();
  const { data: cookieAuth } = await cookieClient.auth.getUser();
  if (cookieAuth.user) {
    return { supabase: cookieClient, user: cookieAuth.user };
  }

  try {
    const auth = headers().get("authorization");
    if (auth?.startsWith("Bearer ")) {
      const jwt = auth.slice(7);
      const bearerClient = createBearerClient(jwt);
      const { data } = await bearerClient.auth.getUser();
      if (data.user) {
        return { supabase: bearerClient, user: data.user };
      }
    }
  } catch {
    /* headers() unavailable outside request scope */
  }

  return { supabase: cookieClient, user: null };
}

export async function getUser() {
  const { user } = await getAuthContext();
  return user;
}

export async function getUserProfile(userId: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();
  if (error) throw error;
  return data;
}

export async function updateUserProfile(userId: string, data: Record<string, unknown>) {
  const supabase = createClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .update(data)
    .eq("id", userId)
    .select()
    .single();
  if (error) throw error;
  return profile;
}
