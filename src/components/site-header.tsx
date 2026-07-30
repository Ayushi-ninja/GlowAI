"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { SignInModal } from "./auth/sign-in-modal";
import { Menu, X, Crown, Sparkles, ChevronDown } from "lucide-react";
import { getInitials } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";

const PRIMARY_LINKS = [
  { href: "/quiz", label: "Quiz" },
  { href: "/scanner", label: "Scanner" },
  { href: "/journal", label: "Journal" },
  { href: "/community", label: "Community" },
  { href: "/pro", label: "Glow Pro" },
];

const MORE_LINKS = [
  { href: "/timeline", label: "Timeline" },
  { href: "/shelf", label: "My Shelf" },
  { href: "/twins", label: "Skin Twins" },
  { href: "/clock", label: "Skin Clock" },
  { href: "/dupes", label: "Dupe Finder" },
  { href: "/persona", label: "My Persona" },
  { href: "/dreams", label: "Sera Dreams" },
];

const ALL_MOBILE_LINKS = [...PRIMARY_LINKS, ...MORE_LINKS];

export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, profile, loading, signOut, isPro } = useAuth();
  const [showSignIn, setShowSignIn] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  const handleSignOut = async () => {
    await signOut();
    setMobileOpen(false);
    router.push("/");
  };

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const moreActive = MORE_LINKS.some((l) => isActive(l.href));

  const displayName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "User";

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    setMoreOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  return (
    <>
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4">
        <div className="glass-nav mx-auto flex h-[3.75rem] max-w-7xl items-center justify-between rounded-full px-3 sm:h-16 sm:px-6">
          <Link
            href="/"
            className="group flex items-center gap-2 rounded-sm pl-1"
            aria-label="GlowAI home"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-gold/30 to-rose/40 ring-1 ring-gold/40 transition-transform group-hover:scale-105">
              <Sparkles className="h-3.5 w-3.5 text-gold" aria-hidden />
            </span>
            <span className="nav-brand text-[1.65rem] text-inverse sm:text-[1.85rem]">
              Glow
              <span className="italic text-rose">AI</span>
            </span>
          </Link>

          <nav
            className="hidden items-center gap-5 xl:gap-6 lg:flex"
            aria-label="Main navigation"
          >
            {PRIMARY_LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="nav-link"
                data-active={isActive(href) ? "true" : "false"}
              >
                {label}
              </Link>
            ))}

            <div className="relative" ref={moreRef}>
              <button
                type="button"
                className="nav-link inline-flex items-center gap-1"
                data-active={moreActive || moreOpen ? "true" : "false"}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                onClick={() => setMoreOpen((v) => !v)}
              >
                Explore
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${moreOpen ? "rotate-180" : ""}`}
                />
              </button>
              {moreOpen && (
                <div
                  role="menu"
                  className="absolute left-1/2 top-[calc(100%+0.85rem)] z-50 w-52 -translate-x-1/2 overflow-hidden rounded-2xl border border-gold/25 bg-[rgb(44_36_32/0.95)] p-2 shadow-2xl backdrop-blur-xl"
                >
                  {MORE_LINKS.map(({ href, label }) => (
                    <Link
                      key={href}
                      href={href}
                      role="menuitem"
                      className={`block rounded-xl px-3 py-2.5 font-nav text-lg transition-colors ${
                        isActive(href)
                          ? "bg-inverse/12 text-inverse"
                          : "text-inverse/75 hover:bg-inverse/10 hover:text-inverse"
                      }`}
                    >
                      {label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            <ThemeToggle variant="glass" />
            {loading ? (
              <div className="h-8 w-20 animate-pulse rounded-full bg-inverse/15" />
            ) : user ? (
              <>
                {isPro && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-gold/30 bg-gold/15 px-3 py-1 font-nav text-sm text-gold">
                    <Crown className="h-3 w-3" />
                    Pro
                  </span>
                )}
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 rounded-full border border-inverse/15 bg-inverse/5 px-3 py-1.5 text-sm text-inverse/85 transition-colors hover:border-gold/35 hover:bg-inverse/10 hover:text-inverse"
                >
                  {profile?.avatar_url ? (
                    <Image
                      src={profile.avatar_url}
                      alt={displayName}
                      width={28}
                      height={28}
                      className="rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-rose font-nav text-sm text-inverse">
                      {getInitials(displayName)}
                    </span>
                  )}
                  <span className="hidden font-nav text-base tracking-wide xl:inline">
                    Dashboard
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-full border border-inverse/20 px-4 py-1.5 font-nav text-base text-inverse/75 transition-colors hover:border-inverse/45 hover:text-inverse"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShowSignIn(true)}
                  className="rounded-full px-3 py-1.5 font-nav text-base text-inverse/80 transition-colors hover:bg-inverse/10 hover:text-inverse"
                >
                  Sign in
                </button>
                <Link
                  href="/pro"
                  className="cta-sparkle rounded-full px-5 py-2 font-nav text-base font-medium tracking-wide"
                >
                  Get Pro
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 lg:hidden">
            <ThemeToggle variant="glass" />
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-full text-inverse/80 transition-colors hover:bg-inverse/10 hover:text-inverse"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              onClick={() => setMobileOpen((v) => !v)}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="glass-nav mx-auto mt-2 max-w-7xl rounded-[22px] px-2 py-3 lg:hidden">
            <nav id="mobile-nav" aria-label="Mobile navigation" className="space-y-0.5 px-2">
              {ALL_MOBILE_LINKS.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  className={`block rounded-xl px-4 py-3 font-nav text-xl transition-colors ${
                    isActive(href)
                      ? "bg-inverse/15 text-inverse"
                      : "text-inverse/75 hover:bg-inverse/10 hover:text-inverse"
                  }`}
                >
                  {label}
                </Link>
              ))}

              <div className="mt-2 space-y-2 border-t border-inverse/15 pt-3">
                {loading ? null : user ? (
                  <>
                    <Link
                      href="/dashboard"
                      onClick={() => setMobileOpen(false)}
                      className="block rounded-xl px-4 py-3 font-nav text-xl text-inverse/80 hover:bg-inverse/10 hover:text-inverse"
                    >
                      Dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full rounded-xl px-4 py-3 text-left font-nav text-xl text-inverse/80 hover:bg-inverse/10 hover:text-inverse"
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        setShowSignIn(true);
                      }}
                      className="w-full rounded-xl px-4 py-3 text-left font-nav text-xl text-inverse/80 hover:bg-inverse/10 hover:text-inverse"
                    >
                      Sign in
                    </button>
                    <Link
                      href="/pro"
                      onClick={() => setMobileOpen(false)}
                      className="cta-sparkle block rounded-full px-5 py-2.5 text-center font-nav text-lg"
                    >
                      Get Glow Pro
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <SignInModal isOpen={showSignIn} onClose={() => setShowSignIn(false)} />
    </>
  );
}
