"use client";

import { useState } from "react";
import { Table, TableBody, TableCell, TableRow } from "@/components/coss/table";

interface Item {
  name: string;
  amount: string;
  unit: string | null;
  substitute: string | null;
}

type Measure = "as-written" | "oz" | "tbsp";

/** The switch's buttons, in the order they are printed. */
const MEASURE_KEYS: Measure[] = ["as-written", "oz", "tbsp"];

const ML_PER_OZ = 29.5735;
const ML_PER_TBSP = 15;

/** One decimal at most, and no trailing ".0": a counter is not a spreadsheet. */
function tidy(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/**
 * The amount in the measure the guest is holding. Only volumes convert: a
 * "2 dashes" or "1 lime wedge" is already the unit a bartender uses, and an
 * ounce figure for it would be false precision.
 */
function convert(amount: string, unit: string | null, measure: Measure): { amount: string; unit: string | null } {
  if (measure === "as-written" || !unit) return { amount, unit };
  const value = Number.parseFloat(amount);
  if (!Number.isFinite(value)) return { amount, unit };
  const lower = unit.toLowerCase();
  const millilitres = lower === "ml" ? value : lower === "cl" ? value * 10 : null;
  if (millilitres === null) return { amount, unit };
  return measure === "oz"
    ? { amount: tidy(millilitres / ML_PER_OZ), unit: "oz" }
    : { amount: tidy(millilitres / ML_PER_TBSP), unit: "tbsp" };
}

/**
 * The ingredients as a list to tick off while pouring. The ticks live in the page
 * only: a recipe is made once, standing at the counter, and nothing needs to
 * outlast the visit.
 */
export function IngredientChecklist({
  items,
  substituteLabel,
  measures,
}: {
  items: Item[];
  substituteLabel: string;
  /** The three names of the switch: "as written", "ounces", "tablespoons". */
  measures: Record<Measure | "label", string>;
}) {
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const [measure, setMeasure] = useState<Measure>("as-written");

  function toggle(index: number) {
    setDone((previous) => {
      const next = new Set(previous);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  const convertible = items.some((item) => /^(ml|cl)$/i.test(item.unit ?? ""));

  return (
    <>
      {convertible && (
        <div role="group" aria-label={measures.label} className="mt-8 flex items-center gap-3">
          <span aria-hidden className="edge text-note">{measures.label}</span>
          <div className="flex border border-ink/20">
            {MEASURE_KEYS.map((key) => {
              const on = measure === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setMeasure(key)}
                  className={`edge px-2.5 py-1.5 transition-[background-color,color] duration-[var(--dur-feedback)] ease-out ${
                    on ? "bg-ink text-bone" : "text-note hover:text-ink"
                  } ${key !== "as-written" ? "border-l border-ink/20" : ""}`}
                >
                  {measures[key]}
                </button>
              );
            })}
          </div>
        </div>
      )}
    <Table className={convertible ? "mt-5 text-base" : "mt-8 text-base"}>
      <TableBody>
        {items.map((item, index) => {
          const checked = done.has(index);
          // The strike-through is always laid down and only its colour moves, so a
          // tick fades the line in and an untick fades it out, on the box's clock.
          const strike = `line-through transition-[color,text-decoration-color] duration-[var(--dur-feedback)] ease-out ${
            checked ? "text-ink/40 decoration-ink/40" : "decoration-transparent"
          }`;
          return (
            <TableRow key={`${item.name}-${index}`}>
              <TableCell className="py-0 ps-0 leading-snug whitespace-normal">
                <label className="flex min-h-11 cursor-pointer items-start gap-3 py-3">
                  {/* The same printed box the wait screen ticks off: a square that fills
                      with ink and draws its check, not the platform's own control. The
                      input itself lies over the box at full size and transparent, so the
                      box is the thing pressed and the keyboard still finds a checkbox. */}
                  <span className="relative mt-0.5 size-[1.125rem] shrink-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(index)}
                      className="peer absolute inset-0 z-10 size-full cursor-pointer appearance-none rounded-none opacity-0"
                    />
                    <span
                      aria-hidden
                      className={`pointer-events-none grid size-full place-items-center border transition-[background-color,border-color] duration-[var(--dur-feedback)] ease-out peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink ${checked ? "border-ink bg-ink" : "border-ink/45"}`}
                    >
                      <svg viewBox="0 0 10 10" className="size-2.5 text-bone">
                        <path
                          d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="square"
                          className={`[stroke-dasharray:10] transition-[stroke-dashoffset] duration-[var(--dur-feedback)] ease-out ${
                            checked ? "[stroke-dashoffset:0]" : "[stroke-dashoffset:10]"
                          }`}
                        />
                      </svg>
                    </span>
                  </span>
                  <span className={strike}>
                    {item.name}
                    {item.substitute ? (
                      <span className="mt-1 block text-small text-note">
                        {substituteLabel} {item.substitute}
                      </span>
                    ) : null}
                  </span>
                </label>
              </TableCell>
              <TableCell className={`num py-3.5 pe-0 text-end font-medium leading-snug whitespace-normal ${strike}`}>
                {(() => {
                  const shown = convert(item.amount, item.unit, measure);
                  return shown.unit ? `${shown.amount} ${shown.unit}` : shown.amount;
                })()}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
    </>
  );
}
