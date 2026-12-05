import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, JetBrains_Mono, Noto_Sans_SC, Noto_Serif_SC, Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";
import { DEFAULT_LOCALE, HTML_LANG, isLocale } from "@/lib/i18n";
import { MotionRoot } from "@/components/MotionRoot";
import { SITE_URL } from "@/lib/seo";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

const notoSansSC = Noto_Sans_SC({
  weight: ["400", "500", "600"],
  preload: false,
  variable: "--font-noto-sans-sc",
});

// High-fashion editorial serif for Latin display titles, brand wordmark, and italic accents.
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
});

// Refined Chinese Song/Serif at light/medium weights (400/500/600 — never heavy 700)
// for architectural gallery poise in Chinese headlines.
const notoSerifSC = Noto_Serif_SC({
  weight: ["400", "500", "600"],
  preload: false,
  variable: "--font-noto-serif-sc",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ticket",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "MoodShaker", template: "%s · MoodShaker" },
  icons: {
    icon: { url: "/favicon.ico", sizes: "any", type: "image/x-icon" },
    apple: { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
  },
};

export const viewport: Viewport = {
  themeColor: "#0e0d0b",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = (await headers()).get("x-locale");

  return (
    <html
      lang={HTML_LANG[isLocale(locale) ? locale : DEFAULT_LOCALE]}
      className={`${plusJakarta.variable} ${notoSansSC.variable} ${cormorant.variable} ${notoSerifSC.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <noscript>
          <style>{`[data-motion]{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        <MotionRoot>{children}</MotionRoot>
      </body>
    </html>
  );
}
