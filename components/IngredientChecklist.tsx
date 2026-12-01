"use client";

import { useState } from "react";
import { Table, TableBody, TableCell, TableRow } from "@/components/coss/table";

interface Item {
  name: string;
  amount: string;
  unit: string | null;
  substitute: string | null;
}

/**
 * The ingredients as a list to tick off while pouring. The ticks live in the page
 * only: a recipe is made once, standing at the counter, and nothing needs to
 * outlast the visit.
 */
export function IngredientChecklist({ items, substituteLabel }: { items: Item[]; substituteLabel: string }) {
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());

  function toggle(index: number) {
    setDone((previous) => {
      const next = new Set(previous);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  return (
    <Table className="mt-8 text-base">
      <TableBody>
        {items.map((item, index) => {
          const checked = done.has(index);
          return (
            <TableRow key={`${item.name}-${index}`}>
              <TableCell className="py-0 ps-0 leading-snug whitespace-normal">
                <label className="flex min-h-11 cursor-pointer items-start gap-3 py-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(index)}
                    className="mt-1 size-4 shrink-0 cursor-pointer accent-ink"
                  />
                  <span className={`transition-colors duration-[var(--dur-feedback)] ease-out ${checked ? "text-ink/40 line-through" : ""}`}>
                    {item.name}
                    {item.substitute ? (
                      <span className="mt-1 block text-small text-note">
                        {substituteLabel} {item.substitute}
                      </span>
                    ) : null}
                  </span>
                </label>
              </TableCell>
              <TableCell
                className={`num py-3.5 text-end font-medium leading-snug whitespace-normal transition-colors duration-[var(--dur-feedback)] ease-out ${
                  checked ? "text-ink/40 line-through" : ""
                }`}
              >
                {item.amount}
                {item.unit ? ` ${item.unit}` : ""}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
