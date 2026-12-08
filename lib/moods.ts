import type { Mood } from "@/lib/domain/vocabulary";

/**
 * Six calibrated mineral gallery pigments on one OKLCH lightness plane
 * (L 0.818–0.862, C 0.014–0.078). Cocktail studio photographs multiply directly
 * onto these fields so glass refraction and liquid hues stay luminous without
 * white cut-out frames. `app/globals.css` mirrors these hex values;
 * `tests/lib/moods.test.ts` fails if they drift.
 */
export const MOOD_COLORS: Record<Mood, string> = {
  unwind: "#b5cbbd", // celadon mist
  celebrate: "#e8cf94", // champagne ochre
  blue: "#b4c6dc", // slate rain
  romantic: "#e2bec2", // crushed rose clay
  spark: "#cfdba0", // yuzu lime
  reflect: "#ccc9c0", // warm travertine slate
};

/** The oklch() coordinates of the same six mineral gallery pigments. */
export const MOOD_OKLCH: Record<Mood, string> = {
  unwind: "oklch(0.822 0.036 156)",
  celebrate: "oklch(0.855 0.078 86)",
  blue: "oklch(0.818 0.042 248)",
  romantic: "oklch(0.822 0.045 10)",
  spark: "oklch(0.862 0.074 118)",
  reflect: "oklch(0.828 0.014 95)",
};

/** Seed and legacy drinks without an order still receive the warm mineral stone field. */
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
