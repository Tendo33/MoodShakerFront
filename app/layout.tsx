import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Gloock } from "next/font/google";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { ChineseFonts } from "@/components/ChineseFonts";
import { ToastProvider } from "@/components/ui/toast";
import { DEFAULT_LOCALE, HTML_LANG, isLocale } from "@/lib/i18n";
import { PAPER } from "@/lib/moods";
import { SITE_URL } from "@/lib/seo";
import "./globals.css";

const gloock = Gloock({ subsets: ["latin"], weight: "400", variable: "--font-gloock", display: "swap" });

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });

/** The site's own Chinese headings, and no other character: see lib/headline-glyphs.ts. */
const headlineSC = localFont({
  src: "./fonts/headline-sc.woff2",
  weight: "900",
  preload: false,
  variable: "--font-headline-sc",
  display: "swap",
  adjustFontFallback: false,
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
  themeColor: PAPER,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = (await headers()).get("x-locale");

  return (
    <html
      lang={HTML_LANG[isLocale(locale) ? locale : DEFAULT_LOCALE]}
      data-scroll-behavior="smooth"
      className={`${gloock.variable} ${bricolage.variable} ${headlineSC.variable}`}
    >
      <body>
        <ChineseFonts />
        <ToastProvider position="bottom-right">{children}</ToastProvider>
      </body>
    </html>
  );
}
