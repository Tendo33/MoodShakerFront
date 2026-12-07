import type { Mood } from "@/lib/domain/vocabulary";

/**
 * Six Apple-calibrated studio finish tints on one OKLCH lightness plane
 * (L 0.79–0.84, C 0.012–0.086). Used sparingly as whisper-light studio halos
 * and crisp swatch indicators without tinting the pure white/gray architecture.
 * `app/globals.css` mirrors these hex values; `tests/lib/moods.test.ts` fails
 * if they drift.
 */
export const MOOD_COLORS: Record<Mood, string> = {
  unwind: "#a8c7b8", // alpine sage
  celebrate: "#e7ca88", // starlight gold
  blue: "#a4bee0", // sierra mist blue
  romantic: "#e3b5bc", // rose quartz
  spark: "#c6d996", // citrus leaf
  reflect: "#c4c5cb", // natural titanium
};

/** The oklch() coordinates of the same six studio tints. */
export const MOOD_OKLCH: Record<Mood, string> = {
  unwind: "oklch(0.805 0.038 160)",
  celebrate: "oklch(0.840 0.086 85)",
  blue: "oklch(0.790 0.056 250)",
  romantic: "oklch(0.798 0.054 8)",
  spark: "oklch(0.842 0.084 122)",
  reflect: "oklch(0.812 0.012 268)",
};

/** Seed and legacy drinks without an order still receive a clean neutral studio finish. */
export function moodColor(mood: Mood | null | undefined): string {
  return mood ? MOOD_COLORS[mood] : MOOD_COLORS.reflect;
}

/** The mood a visitor most likely has at this hour, so the home page differs by time of day. */
export function moodForHour(hour: number): Mood {
  if (hour >= 5 && hour < 11) return "spark";
  if (hour >= 11 && hour < 17) return "celebrate";
  if (hour >= 17 && hour < 21) return "unwind";
  if (hour >= 21 || hour < 1) return "romantic";
  return "reflect";
}
