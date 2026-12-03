import type { Mood } from "@/lib/domain/vocabulary";

/**
 * The six mood fields, as printing spot inks.
 *
 * Every drink is a white-backdrop photograph laid on the colour of the mood it
 * was poured for, so the palette is a piece of the product, not decoration. The six
 * are calibrated in OKLCH on one lightness plane (L 0.82–0.88) with low chroma
 * (C 0.03–0.11): side by side they read as one ink set rather than a colour
 * swatch fan. The hex values are those OKLCH coordinates converted to sRGB, and
 * `app/globals.css` mirrors them; `tests/lib/moods.test.ts` fails if they drift.
 *
 * The canvas share card reads these hex strings directly, which is why the
 * source of truth here is hex and not a CSS colour function.
 */
export const MOOD_COLORS: Record<Mood, string> = {
  unwind: "#b5d6bb", // sage — a shaded garden seat
  celebrate: "#f2d07a", // saffron — a filled champagne coupe
  blue: "#b0c7e2", // smoke blue — the hour after the last guest
  romantic: "#f3bdbe", // dried rose
  spark: "#cee38e", // lime leaf, not a highlighter
  reflect: "#d4c8b3", // flax and oolong
};

/** The oklch() writings of the same six, for readers who can take them. */
export const MOOD_OKLCH: Record<Mood, string> = {
  unwind: "oklch(0.845 0.052 150)",
  celebrate: "oklch(0.868 0.112 88)",
  blue: "oklch(0.822 0.045 252)",
  romantic: "oklch(0.848 0.062 18)",
  spark: "oklch(0.882 0.112 120)",
  reflect: "oklch(0.838 0.032 82)",
};

/** Seed and legacy drinks without an order still need a field. */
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
