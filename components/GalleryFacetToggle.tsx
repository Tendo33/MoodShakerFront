"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { SlidersHorizontal } from "lucide-react";
import { DUR, EASE_OUT } from "@/lib/motion";

/**
 * Sleek editorial facet disclosure for desktop Gallery:
 * Keeps the primary mood rail airy and unboxed, revealing Spirit / Strength / Flavor
 * facets only on demand (or automatically when a secondary facet is active).
 */
export function GalleryFacetToggle({
  label,
  activeSecondaryCount,
  defaultOpen = false,
  moodRail,
  secondaryFacets,
}: {
  label: string;
  activeSecondaryCount: number;
  defaultOpen?: boolean;
  moodRail: React.ReactNode;
  secondaryFacets: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen || activeSecondaryCount > 0);
  const reduce = useReducedMotion();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-ink/[0.085] py-3">
        <div className="min-w-0 flex-1">{moodRail}</div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={`inline-flex h-8.5 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] ${
            open || activeSecondaryCount > 0
              ? "border-ink/20 bg-white text-ink shadow-[0_1px_2px_rgba(18,18,16,0.05)]"
              : "border-ink/[0.09] bg-transparent text-note hover:border-ink/20 hover:bg-white hover:text-ink"
          }`}
        >
          <SlidersHorizontal className="size-3.5" strokeWidth={1.6} aria-hidden />
          <span>{label}</span>
          {activeSecondaryCount > 0 && (
            <span className="inline-flex size-4.5 items-center justify-center rounded-full bg-ink font-mono text-[10px] font-semibold text-white num">
              {activeSecondaryCount}
            </span>
          )}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="facets"
            initial={reduce ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: DUR.turn, ease: EASE_OUT }}
            className="overflow-hidden"
          >
            <div className="divide-y divide-ink/[0.06] border-b border-ink/[0.085] py-1.5">
              {secondaryFacets}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
