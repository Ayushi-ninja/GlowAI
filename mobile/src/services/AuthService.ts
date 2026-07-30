import { supabase } from "../lib/supabase";

export type MobileUser = {
  id: string;
  name: string;
  email: string;
};

export type MobileProfile = MobileUser & {
  isPro: boolean;
  avatarUrl?: string | null;
  memberSince?: string | null;
  skinType?: string | null;
  concerns: string[];
  routinesCount: number;
  lastQuizAt?: string | null;
};

async function mapUser(): Promise<MobileUser | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  return {
    id: user.id,
    name: profile?.full_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "User",
    email: user.email || "",
  };
}

function formatRelative(dateStr?: string | null) {
  if (!dateStr) return null;
  const then = new Date(dateStr).getTime();
  if (Number.isNaN(then)) return null;
  const days = Math.floor((Date.now() - then) / (1000 * 60 * 60 * 24));
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 14) return `${days} days ago`;
  return new Date(dateStr).toLocaleDateString();
}

async function mapProfile(): Promise<MobileProfile | null> {
  const base = await mapUser();
  if (!base) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, avatar_url, is_pro, created_at")
    .eq("id", base.id)
    .maybeSingle();

  const { data: skin } = await supabase
    .from("skin_profiles")
    .select("skin_type, concerns, updated_at, created_at")
    .eq("user_id", base.id)
    .maybeSingle();

  const { count: routinesCount } = await supabase
    .from("routines")
    .select("id", { count: "exact", head: true })
    .eq("user_id", base.id);

  const quizAt = skin?.updated_at || skin?.created_at || null;

  return {
    ...base,
    name: profile?.full_name || base.name,
    isPro: !!profile?.is_pro,
    avatarUrl: profile?.avatar_url,
    memberSince: profile?.created_at
      ? new Date(profile.created_at).toLocaleDateString("en-IN", {
          month: "long",
          year: "numeric",
        })
      : null,
    skinType: skin?.skin_type
      ? String(skin.skin_type).charAt(0).toUpperCase() + String(skin.skin_type).slice(1)
      : null,
    concerns: Array.isArray(skin?.concerns) ? skin!.concerns.map(String) : [],
    routinesCount: routinesCount ?? 0,
    lastQuizAt: formatRelative(quizAt),
  };
}

export const AuthService = {
  checkAuthStatus: async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      return { isAuthenticated: false as const, user: null };
    }
    const user = await mapUser();
    return { isAuthenticated: !!user, user };
  },

  login: async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    const user = await mapUser();
    return { success: true as const, session: data.session, user };
  },

  /** Passwordless OTP — matches web GlowAI auth */
  sendMagicOtp: async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true },
    });
    if (error) throw error;
    return { success: true as const };
  },

  verifyOtp: async (email: string, token: string) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: "email",
    });
    if (error) throw error;
    const user = await mapUser();
    return { success: true as const, session: data.session, user };
  },

  register: async (name: string, email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim() },
      },
    });
    if (error) throw error;

    if (data.user) {
      await supabase.from("profiles").upsert({
        id: data.user.id,
        full_name: name.trim(),
      });
    }

    return { success: true as const, needsEmailConfirm: !data.session };
  },

  logout: async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    return { success: true as const };
  },

  getProfile: async () => mapProfile(),

  getAccessToken: async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  },
};
