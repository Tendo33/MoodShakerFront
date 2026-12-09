import type { Mood } from "@/lib/domain/vocabulary";

/**
 * Six calibrated ultra-light optical studio paper tints on one OKLCH lightness
 * plane (L 0.964–0.974, C 0.002–0.014). Both seeded transparent WebPs and newly
 * generated white-background studio photographs multiply cleanly (`mix-blend-mode:
 * multiply`) onto these optical plates with zero white cutout seams.
 * `app/globals.css` mirrors these hex values; `tests/lib/moods.test.ts` verifies parity.
 */
export const MOOD_COLORS: Record<Mood, string> = {
  unwind: "#f2f6f3", // celadon optical mist
  celebrate: "#f9f6ee", // champagne optical paper
  blue: "#f1f5fa", // atmospheric ice tint
  romantic: "#faf2f4", // rose quartz paper
  spark: "#f5f8ee", // yuzu optical paper
  reflect: "#f4f4f5", // archival slate paper
};

/** The oklch() coordinates of the same six optical studio paper tints. */
export const MOOD_OKLCH: Record<Mood, string> = {
  unwind: "oklch(0.968 0.008 155)",
  celebrate: "oklch(0.972 0.012 88)",
  blue: "oklch(0.966 0.010 248)",
  romantic: "oklch(0.964 0.011 8)",
  spark: "oklch(0.974 0.014 118)",
  reflect: "oklch(0.964 0.002 260)",
};

/**
 * Six chromatic constellation accents used exclusively as 6px mood dots and
 * nocturnal stage highlights (<2% screen area).
 */
export const MOOD_DOTS: Record<Mood, string> = {
  unwind: "#2b946a",
  celebrate: "#cc9020",
  blue: "#4676c4",
  romantic: "#cc4765",
  spark: "#71a629",
  reflect: "#686a70",
};

/** Seed and legacy drinks without an order receive the archival slate optical paper. */
export function moodColor(mood: Mood | null | undefined): string {
  return mood ? MOOD_COLORS[mood] : MOOD_COLORS.reflect;
}

/** Chromatic constellation dot accent for a mood. */
export function moodDot(mood: Mood | null | undefined): string {
  return mood ? MOOD_DOTS[mood] : MOOD_DOTS.reflect;
}

/** The mood a visitor most likely has at this hour, so the home page differs by time of day. */
export function moodForHour(hour: number): Mood {
  if (hour >= 5 && hour < 11) return "spark";
  if (hour >= 11 && hour < 17) return "celebrate";
  if (hour >= 17 && hour < 21) return "unwind";
  if (hour >= 21 || hour < 1) return "romantic";
  return "reflect";
}
