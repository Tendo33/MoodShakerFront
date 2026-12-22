/**
 * The recipe while it is still being written, in the guest's language only.
 * It is provisional: a repair starts it over, and the finished drink replaces it.
 */
export interface PartialIngredient {
  name: string;
  amount: string;
  unit: string | null;
  substitute: string | null;
}

export interface PartialStep {
  description: string;
  tips: string | null;
}

export type RecipePartial =
  | { field: "name" | "description" | "servingGlass"; value: string }
  | { field: "ingredient"; index: number; value: PartialIngredient }
  | { field: "step"; index: number; value: PartialStep }
  /** The guest's version is complete. The other language and the checks still follow. */
  | { field: "written" }
  /** The draft did not hold up and is being written again. Drop everything shown so far. */
  | { field: "reset" };

export interface PartialRecipe {
  name: string | null;
  description: string | null;
  servingGlass: string | null;
  ingredients: PartialIngredient[];
  steps: PartialStep[];
  written: boolean;
  /** True from a reset until the finished drink arrives. */
  rewritten: boolean;
}

export const EMPTY_PARTIAL: PartialRecipe = {
  name: null,
  description: null,
  servingGlass: null,
  ingredients: [],
  steps: [],
  written: false,
  rewritten: false,
};

export function applyPartial(state: PartialRecipe, partial: RecipePartial): PartialRecipe {
  switch (partial.field) {
    case "reset":
      return { ...EMPTY_PARTIAL, rewritten: true };
    case "written":
      return { ...state, written: true };
    case "ingredient":
      return { ...state, ingredients: Object.assign([...state.ingredients], { [partial.index]: partial.value }) };
    case "step":
      return { ...state, steps: Object.assign([...state.steps], { [partial.index]: partial.value }) };
    default:
      return { ...state, [partial.field]: partial.value };
  }
}
