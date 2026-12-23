import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Gloock, Noto_Sans_SC, Noto_Serif_SC } from "next/font/google";
import { headers } from "next/headers";
import { MotionRoot } from "@/components/MotionRoot";
import { ToastProvider } from "@/components/ui/toast";
import { DEFAULT_LOCALE, HTML_LANG, isLocale } from "@/lib/i18n";
import { PAPER } from "@/lib/moods";
import { SITE_URL } from "@/lib/seo";
import "./globals.css";

const gloock = Gloock({ subsets: ["latin"], weight: "400", variable: "--font-gloock", display: "swap" });

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });

/** Headlines in Chinese. One weight, because every heading uses the same one. */
const notoSerifSC = Noto_Serif_SC({
  weight: "900",
  preload: false,
  variable: "--font-noto-serif-sc",
  display: "swap",
});

/** For systems without PingFang or YaHei. */
const notoSansSC = Noto_Sans_SC({
  weight: ["400", "600"],
  preload: false,
  variable: "--font-noto-sans-sc",
  display: "swap",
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
      className={`${gloock.variable} ${bricolage.variable} ${notoSerifSC.variable} ${notoSansSC.variable}`}
    >
      <body>
        <MotionRoot>
          <ToastProvider position="bottom-right">{children}</ToastProvider>
        </MotionRoot>
      </body>
    </html>
  );
}
