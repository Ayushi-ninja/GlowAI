import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { ANON_SESSION_COOKIE } from "@/lib/quiz-storage";

export async function middleware(req: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: req.headers,
    },
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (url && anonKey) {
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        get(name: string) {
          return req.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          req.cookies.set({ name, value, ...options });
          response = NextResponse.next({
            request: {
              headers: req.headers,
            },
          });
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          req.cookies.set({ name, value: "", ...options });
          response = NextResponse.next({
            request: {
              headers: req.headers,
            },
          });
          response.cookies.set({ name, value: "", ...options });
        },
      },
    });

    // Refresh session
    const { data: { user } } = await supabase.auth.getUser();

    // Protect authenticated routes (never block /auth/* callback)
    const path = req.nextUrl.pathname;
    const isAuthCallback = path.startsWith("/auth/callback");
    const isDashboard = path.startsWith("/dashboard");
    const isApiUserRoute = path.startsWith("/api/user") || path.startsWith("/api/upload");

    if (!user && !isAuthCallback) {
      if (isDashboard) {
        const login = new URL("/auth", req.url);
        login.searchParams.set("next", path);
        return NextResponse.redirect(login);
      }
      if (isApiUserRoute) {
        return NextResponse.json({ error: "Authentication required" }, { status: 401 });
      }
    }
  }

  // Handle anonymous session cookie
  if (!req.cookies.get(ANON_SESSION_COOKIE)) {
    response.cookies.set(ANON_SESSION_COOKIE, globalThis.crypto.randomUUID(), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  // Add security headers
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  if (process.env.NODE_ENV === "production") {
    response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
