import { format, type Dictionary } from "@/lib/dictionaries";
import type { DrinkSummary } from "@/lib/summaries";

/** What a drink on the shelf says under its name: "低度，为放松而调" / "Light, poured for Unwind". */
export function drinkLine(drink: Pick<DrinkSummary, "alcoholLevel" | "mood">, { vocab, options, gallery }: Pick<Dictionary, "vocab" | "options" | "gallery">): string {
  const strength = vocab.alcohol[drink.alcoholLevel];
  return drink.mood ? format(gallery.shelfLine, { strength, mood: options.moods[drink.mood].label }) : strength;
}
