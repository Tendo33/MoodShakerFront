import { z } from "zod";
import { ALCOHOL_LEVELS, BASE_SPIRITS, FLAVOR_PROFILES } from "@/lib/domain/vocabulary";

/**
 * The single definition of a recipe. The TypeScript type, the JSON Schema sent
 * to the model, and the validator for both model output and stored rows all
 * derive from this object, so they cannot drift apart.
 */

const text = z.object({ cn: z.string().trim().min(1), en: z.string().trim().min(1) });
const optionalText = text.nullable();

export const recipeSchema = z.object({
  name: text,
  description: text,
  matchReason: text,
  servingGlass: text,
  timeRequired: text,
  /** English description of the drink's look, used only to brief the image model. */
  appearance: z.string().trim().max(400).nullable().default(null),
  baseSpirit: z.enum(BASE_SPIRITS),
  alcoholLevel: z.enum(ALCOHOL_LEVELS),
  flavorProfiles: z.array(z.enum(FLAVOR_PROFILES)).min(1).max(5),
  ingredients: z
    .array(z.object({ name: text, amount: text, unit: optionalText, substitute: optionalText }))
    .min(1)
    .max(15),
  tools: z.array(z.object({ name: text, alternative: optionalText })).max(10),
  steps: z
    .array(z.object({ stepNumber: z.number().int().positive(), description: text, tips: optionalText }))
    .min(1)
    .max(15),
});

export type Recipe = z.infer<typeof recipeSchema>;

/** Validation issues in a compact form the model can act on in a repair turn. */
export function describeIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 12)
    .map((issue) => `- ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
}
