import type { Dictionary } from "@/lib/dictionaries";
import type { Locale } from "@/lib/i18n";
import type { DrinkSummary } from "@/lib/summaries";

/** What a drink on the shelf says under its name: "低度，金酒" / "Light, gin". */
export function drinkLine(drink: Pick<DrinkSummary, "alcoholLevel" | "baseSpirit">, { vocab }: Pick<Dictionary, "vocab">, locale: Locale): string {
  const strength = vocab.alcohol[drink.alcoholLevel];
  if (drink.baseSpirit === "none" || drink.baseSpirit === "other") return strength;
  const spirit = vocab.spirits[drink.baseSpirit];
  return locale === "cn" ? `${strength}，${spirit}` : `${strength}, ${spirit.toLowerCase()}`;
}
