import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * PKCE OAuth callback.
 * Must set session cookies on the *redirect response* — otherwise login
 * appears to succeed then immediately loses the session.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const oauthErrorDescription = searchParams.get("error_description");

  // Prefer ?next=…, then cookie set before OAuth, then home
  const nextParam = searchParams.get("next");
  const nextCookie = request.cookies.get("glowai_auth_next")?.value;
  let next = nextParam || nextCookie || "/";
  if (!next.startsWith("/") || next.startsWith("//")) {
    next = "/";
  }

  if (oauthError) {
    const msg = encodeURIComponent(oauthErrorDescription || oauthError);
    return NextResponse.redirect(`${origin}/auth?error=${msg}`);
  }

  if (!code) {
    return NextResponse.redirect(
      `${origin}/auth?error=${encodeURIComponent("Missing auth code. Try signing in again.")}`
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return NextResponse.redirect(
      `${origin}/auth?error=${encodeURIComponent("Supabase is not configured.")}`
    );
  }

  let response = NextResponse.redirect(`${origin}${next}`);

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.redirect(`${origin}${next}`);
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("[auth/callback] exchangeCodeForSession:", error.message);
    return NextResponse.redirect(
      `${origin}/auth?error=${encodeURIComponent(error.message)}`
    );
  }

  // Clear one-time return path cookie
  response.cookies.set("glowai_auth_next", "", {
    path: "/",
    maxAge: 0,
  });

  return response;
}
