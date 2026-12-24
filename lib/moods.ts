import type { Mood } from "@/lib/domain/vocabulary";

/**
 * One mood, one room. `field` fills the screen and `ink` is everything drawn on
 * it. `app/globals.css` holds the same values for the page; these are for what
 * CSS cannot reach (the share card's canvas, the browser's own bar). `tests/lib/moods.test.ts` keeps
 * the two equal and the pairs readable.
 */
export const ROOMS: Record<Mood, { field: string; ink: string }> = {
  unwind: { field: "#8bc79e", ink: "#10281c" },
  celebrate: { field: "#f7b64a", ink: "#391a03" },
  blue: { field: "#98b6ee", ink: "#101d3d" },
  romantic: { field: "#eb9db4", ink: "#3f0a1f" },
  spark: { field: "#cfdd5c", ink: "#263008" },
  reflect: { field: "#b5a8d6", ink: "#1f1438" },
};

export const PAPER = "#fffdf6";
export const DARK = "#17130f";

/** The room of a drink nobody named a mood for. */
export const DEFAULT_MOOD: Mood = "unwind";
