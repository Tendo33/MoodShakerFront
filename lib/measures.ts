import type { AlcoholLevel, BaseSpirit } from "@/lib/domain/vocabulary";

export type Measure = "as-written" | "oz" | "tbsp";
export const MEASURE_KEYS: Measure[] = ["as-written", "oz", "tbsp"];
export const SERVING_OPTIONS = [1, 2, 4] as const;

const ML_PER_OZ = 29.5735;
const ML_PER_TBSP = 15;

/** One decimal at most, and no trailing ".0". */
function tidy(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/** Parses simple decimal or fraction amounts like "45", "1.5", or "1/2". */
export function parseNumericAmount(raw: string): number | null {
  const trimmed = raw.trim();
  const fraction = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(trimmed);
  if (fraction) {
    const num = Number.parseFloat(fraction[1]);
    const den = Number.parseFloat(fraction[2]);
    return den > 0 ? num / den : null;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const value = Number.parseFloat(trimmed);
    return Number.isFinite(value) ? value : null;
  }
  return null;
}

/**
 * Scales numeric ingredient amounts by servings and converts ml/cl volumes into
 * ounces or tablespoons when requested. Non-numeric cues (e.g. "Top up") stay untouched.
 */
export function formatMeasure(
  amount: string,
  unit: string | null,
  measure: Measure,
  servings: number,
): { amount: string; unit: string | null } {
  const numeric = parseNumericAmount(amount);
  if (numeric === null) return { amount, unit };

  const scaled = numeric * servings;
  if (measure === "as-written" || !unit) {
    return { amount: tidy(scaled), unit };
  }
  const lower = unit.toLowerCase();
  const millilitres = lower === "ml" ? scaled : lower === "cl" ? scaled * 10 : null;
  if (millilitres === null) {
    return { amount: tidy(scaled), unit };
  }
  return measure === "oz"
    ? { amount: tidy(millilitres / ML_PER_OZ), unit: "oz" }
    : { amount: tidy(millilitres / ML_PER_TBSP), unit: "tbsp" };
}

/**
 * Builds a concise spirit + alcohol spec list without duplicating
 * "Non-alcoholic · Alcohol-free" in English or "无酒精 · 无酒精" in Chinese.
 */
export function spiritAndStrengthLabels(
  baseSpirit: BaseSpirit,
  alcoholLevel: AlcoholLevel,
  spirits: Record<BaseSpirit, string>,
  alcohol: Record<AlcoholLevel, string>,
): string[] {
  if (baseSpirit === "none" && alcoholLevel === "none") {
    return [alcohol.none];
  }
  return Array.from(new Set([spirits[baseSpirit], alcohol[alcoholLevel]].filter(Boolean)));
}
