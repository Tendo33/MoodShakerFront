import type { Mood } from "@/lib/domain/vocabulary";

/**
 * The six botanical & mineral mood inks.
 *
 * Calibrated on one OKLCH lightness plane (L 0.78–0.85) with restrained chroma
 * (C 0.025–0.088). Instead of loud flat colour blocks behind glassware, the UI
 * uses these hues as luminous radial studio washes on warm alabaster plinths and
 * as crisp indicator swatches. `app/globals.css` mirrors these hex values;
 * `tests/lib/moods.test.ts` fails if they drift.
 */
export const MOOD_COLORS: Record<Mood, string> = {
  unwind: "#a9c5b4", // celadon eucalyptus
  celebrate: "#e6c987", // champagne amber
  blue: "#a7bdd4", // twilight slate
  romantic: "#dfb3b6", // velvet blush
  spark: "#c5d597", // yuzu botanical
  reflect: "#ccc0b0", // smoked oak
};

/** The oklch() coordinates of the same six inks. */
export const MOOD_OKLCH: Record<Mood, string> = {
  unwind: "oklch(0.802 0.036 155)",
  celebrate: "oklch(0.842 0.088 86)",
  blue: "oklch(0.785 0.044 248)",
  romantic: "oklch(0.794 0.048 14)",
  spark: "oklch(0.845 0.078 122)",
  reflect: "oklch(0.805 0.025 78)",
};

/** Seed and legacy drinks without an order still receive a calm studio wash. */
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
