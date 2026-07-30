import type { Metadata } from "next";
import { Cormorant_Garamond, DM_Sans, Playfair_Display } from "next/font/google";
import { AppProviders } from "./providers";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SeraWidget } from "@/components/SeraWidget";
import { ThemeToaster } from "@/components/theme-toaster";
import { CoolAtmosphere } from "@/components/CoolAtmosphere";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "GlowAI — Personalized Skincare Routines for Indian Skin",
    template: "%s · GlowAI",
  },
  description:
    "AI-powered skincare routines built for Indian skin tones, climate, and budget. Free quiz, ingredient scanner, and personalized AM/PM plans.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://glowai.com"),
  openGraph: {
    siteName: "GlowAI",
    type: "website",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en-IN"
      className={`${playfair.variable} ${cormorant.variable} ${dmSans.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen">
        <AppProviders>
          <a href="#main-content" className="skip-nav">
            Skip to main content
          </a>
          <div className="flex min-h-screen flex-col">
            <SiteHeader />
            <main id="main-content" className="flex-1">{children}</main>
            <SiteFooter />
          </div>
          <CoolAtmosphere />
          <SeraWidget />
          <ThemeToaster />
        </AppProviders>
      </body>
    </html>
  );
}
