import type { Recipe } from "@/lib/domain/recipe";
import type { AlcoholLevel, BaseSpirit, FlavorProfile } from "@/lib/domain/vocabulary";
import type { Locale, LocalizedText } from "@/lib/i18n";

/** A recipe flattened to one language, ready to render. */
export interface RecipeView {
  name: string;
  /** The other language's name, shown as a subtitle on the menu card. */
  altName: string;
  description: string;
  matchReason: string;
  servingGlass: string;
  timeRequired: string;
  baseSpirit: BaseSpirit;
  alcoholLevel: AlcoholLevel;
  flavorProfiles: FlavorProfile[];
  ingredients: { name: string; amount: string; unit: string | null; substitute: string | null }[];
  tools: { name: string; alternative: string | null }[];
  steps: { stepNumber: number; description: string; tips: string | null }[];
}

export function localize(recipe: Recipe, locale: Locale): RecipeView {
  const pick = (value: LocalizedText) => value[locale];
  const pickOptional = (value: LocalizedText | null) => (value ? value[locale] : null);
  const other: Locale = locale === "cn" ? "en" : "cn";

  return {
    name: pick(recipe.name),
    altName: recipe.name[other],
    description: pick(recipe.description),
    matchReason: pick(recipe.matchReason),
    servingGlass: pick(recipe.servingGlass),
    timeRequired: pick(recipe.timeRequired),
    baseSpirit: recipe.baseSpirit,
    alcoholLevel: recipe.alcoholLevel,
    flavorProfiles: recipe.flavorProfiles,
    ingredients: recipe.ingredients.map((item) => ({
      name: pick(item.name),
      amount: pick(item.amount),
      unit: pickOptional(item.unit),
      substitute: pickOptional(item.substitute),
    })),
    tools: recipe.tools.map((item) => ({
      name: pick(item.name),
      alternative: pickOptional(item.alternative),
    })),
    steps: [...recipe.steps]
      .sort((a, b) => a.stepNumber - b.stepNumber)
      .map((step) => ({
        stepNumber: step.stepNumber,
        description: pick(step.description),
        tips: pickOptional(step.tips),
      })),
  };
}
