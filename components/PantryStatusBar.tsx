"use client";

import { Check, Plus } from "lucide-react";
import { toastManager } from "@/components/ui/toast";
import { canMakeWithPantry, togglePantrySpirit, usePantry } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import { STOCKABLE_SPIRITS, type BaseSpirit, type StockableSpirit } from "@/lib/domain/vocabulary";

const STOCKABLE = new Set<string>(STOCKABLE_SPIRITS);

/**
 * Quiet architectural pantry indicator on cocktail detail sheets:
 * Shows whether the user can mix this drink right now with their Home Pantry,
 * or lets them mark the base bottle stocked in one click.
 */
export function PantryStatusBar({
  baseSpirit,
  spiritLabel,
  labels,
}: {
  baseSpirit: BaseSpirit;
  spiritLabel: string;
  labels: Pick<
    Dictionary["bar"],
    | "pantryReadyDetail"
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
    return (
      <div data-no-print className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-ink/85">
        <span aria-hidden className="grid size-4 place-items-center rounded-full bg-success/15 text-success">
          <Check className="size-2.5" strokeWidth={2.5} />
        </span>
        <span>{format(labels.pantryReadyDetail, { spirit: spiritLabel })}</span>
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
