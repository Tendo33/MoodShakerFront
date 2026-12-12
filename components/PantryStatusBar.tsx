"use client";

import { Check, Plus } from "lucide-react";
import { toastManager } from "@/components/ui/toast";
import {
  assessRecipePantry,
  canMakeWithPantry,
  togglePantrySpirit,
  usePantry,
} from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { Locale } from "@/lib/i18n";
import { STOCKABLE_SPIRITS, type BaseSpirit, type StockableSpirit } from "@/lib/domain/vocabulary";

const STOCKABLE = new Set<string>(STOCKABLE_SPIRITS);
const MAX_EXTRA_ITEMS = 3;

function formatExtraItems(items: readonly string[], locale: Locale): string {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of items) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(trimmed);
  }
  if (unique.length === 0) return "";
  const sep = locale === "cn" ? "、" : ", ";
  if (unique.length <= MAX_EXTRA_ITEMS) return unique.join(sep);
  return `${unique.slice(0, MAX_EXTRA_ITEMS).join(sep)} +${unique.length - MAX_EXTRA_ITEMS}`;
}

/**
 * Quiet architectural pantry indicator on cocktail detail sheets:
 * Shows whether the user can mix this drink right now with their Home Pantry,
 * surfaces extra specialty spirits/modifiers when needed, or lets them mark
 * the base bottle stocked in one click.
 */
export function PantryStatusBar({
  baseSpirit,
  spiritLabel,
  ingredientNames,
  spiritLabels,
  locale = "en",
  labels,
}: {
  baseSpirit: BaseSpirit;
  spiritLabel: string;
  ingredientNames?: readonly string[];
  spiritLabels?: Partial<Record<StockableSpirit, string>>;
  locale?: Locale;
  labels: Pick<
    Dictionary["bar"],
    | "pantryReadyDetail"
    | "pantryAlsoNeeds"
    | "pantryReadyMocktail"
    | "pantryMissingDetail"
    | "pantryMarkOwned"
    | "pantryMarkedToast"
  >;
}) {
  const pantry = usePantry();

  if (baseSpirit === "other") return null;

  if (baseSpirit === "none") {
    return (
      <div data-no-print className="mt-4 inline-flex items-center gap-2 text-xs text-note">
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-success" />
        <span>{labels.pantryReadyMocktail}</span>
      </div>
    );
  }

  const ready = canMakeWithPantry(baseSpirit, pantry);
  const stockable = STOCKABLE.has(baseSpirit);

  if (ready) {
    const extraText =
      ingredientNames && ingredientNames.length > 0
        ? (() => {
            const assessment = assessRecipePantry(baseSpirit, ingredientNames, pantry);
            const extras = [
              ...assessment.missingSpirits.map((s) => spiritLabels?.[s] ?? s),
              ...assessment.specialtyModifiers,
            ];
            return formatExtraItems(extras, locale);
          })()
        : "";

    return (
      <div
        data-no-print
        className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-ink/85"
      >
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden
            className="grid size-4 shrink-0 place-items-center rounded-full bg-success/15 text-success"
          >
            <Check className="size-2.5" strokeWidth={2.5} />
          </span>
          <span>{format(labels.pantryReadyDetail, { spirit: spiritLabel })}</span>
        </span>
        {extraText ? (
          <span className="font-normal text-note">
            <span aria-hidden className="mr-1.5 text-ink/25">
              ·
            </span>
            {format(labels.pantryAlsoNeeds, { items: extraText })}
          </span>
        ) : null}
      </div>
    );
  }

  if (!stockable) return null;

  return (
    <div data-no-print className="mt-4 flex flex-wrap items-center gap-2.5 text-xs text-note">
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-ink/25" />
        <span>{format(labels.pantryMissingDetail, { spirit: spiritLabel })}</span>
      </span>
      <button
        type="button"
        onClick={() => {
          togglePantrySpirit(baseSpirit as StockableSpirit);
          toastManager.add({
            title: format(labels.pantryMarkedToast, { spirit: spiritLabel }),
            type: "success",
          });
        }}
        className="inline-flex h-6.5 items-center gap-1 rounded-full border border-ink/[0.11] bg-white px-2.5 text-[11px] font-medium text-ink transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] hover:border-ink/25 hover:bg-surface active:scale-[0.97]"
      >
        <Plus className="size-3 text-note" strokeWidth={2} aria-hidden />
        <span>{labels.pantryMarkOwned}</span>
      </button>
    </div>
  );
}
