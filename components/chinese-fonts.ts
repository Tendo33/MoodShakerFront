import { Noto_Sans_SC, Noto_Serif_SC } from "next/font/google";

/** Drink names and other headings that are not the site's own words. One weight, because every heading uses the same one. */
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

export const classes = [notoSerifSC.variable, notoSansSC.variable];
