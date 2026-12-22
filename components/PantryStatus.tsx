"use client";

import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/toast";
import { assessRecipePantry, togglePantrySpirit, usePantry } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import { STOCKABLE_SPIRITS, type StockableSpirit } from "@/lib/domain/vocabulary";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Locale } from "@/lib/i18n";

/** Whether the bottles at home are enough, in a sentence, and what is still missing. */
export function PantryStatus({ recipe, locale, dict }: { recipe: RecipeView; locale: Locale; dict: Pick<Dictionary, "bar" | "vocab"> }) {
  const pantry = usePantry();
  const t = dict.bar;
  const { baseSpirit } = recipe;
  if (baseSpirit === "other") return null;
  if (baseSpirit === "none") return <p data-no-print className="mt-4">{t.pantryMocktail}</p>;

  const named = (spirit: StockableSpirit) => (locale === "en" ? dict.vocab.spirits[spirit].toLowerCase() : dict.vocab.spirits[spirit]);
  const spirit = STOCKABLE_SPIRITS.find((item) => item === baseSpirit)!;
  const { hasBaseSpirit, missingSpirits, specialtyModifiers } = assessRecipePantry(baseSpirit, recipe.ingredients.map((item) => item.name), pantry);
  if (!hasBaseSpirit) {
    return (
      <p data-no-print className="mt-4 flex flex-wrap items-center gap-x-4">
        <span>{format(t.pantryMissing, { spirit: named(spirit) })}</span>
        <Button
          variant="link"
          size="inline"
          onClick={() => {
            togglePantrySpirit(spirit);
            toastManager.add({ title: format(t.pantryMarked, { spirit: dict.vocab.spirits[spirit] }), type: "success" });
          }}
        >
          {t.pantryMarkOwned}
        </Button>
      </p>
    );
  }
  const others = [...new Set([...missingSpirits.map(named), ...specialtyModifiers.map((name) => (locale === "en" ? name.toLowerCase() : name))])];
  return (
    <p data-no-print className="mt-4">
      {format(t.pantryReady, { spirit: named(spirit) })}
      {others.length > 0 && ` ${format(t.pantryAlsoNeeds, { items: others.join(locale === "cn" ? "、" : ", ") })}`}
    </p>
  );
}
