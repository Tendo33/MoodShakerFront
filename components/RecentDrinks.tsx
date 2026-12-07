"use client";

import * as motion from "motion/react-client";
import { BEAT, DUR, EASE_OUT, NUDGE } from "@/lib/motion";
import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { BackupPanel } from "@/components/BackupPanel";
import { useSavedDrinks } from "@/lib/client";
import { format, type Dictionary } from "@/lib/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS } from "@/lib/moods";

const SHOWN = 8;

export function RecentDrinks({
  locale,
  title,
  hint,
  more,
  less,
  backup,
}: {
  locale: Locale;
  title: string;
  hint: string;
  more: string;
  less: string;
  backup: Dictionary["backup"];
}) {
  const drinks = useSavedDrinks();
  const [expanded, setExpanded] = useState(false);
  if (!drinks || drinks.length === 0) return null;
  const hidden = drinks.length - SHOWN;
  const visible = expanded || hidden <= 0 ? drinks : drinks.slice(0, SHOWN);

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: DUR.feedback, ease: EASE_OUT }}
      className="bg-surface py-16 sm:py-22"
      aria-labelledby="yours-heading"
    >
      <div className="frame">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="yours-heading" className="text-head text-ink">
            <span>{title}</span>
            <span className="text-note"> {hint}</span>
          </h2>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-note shadow-[0_1px_3px_rgba(0,0,0,0.06)] num">
            {drinks.length}
          </span>
        </div>

        <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {visible.map((drink, index) => {
            const revealed = expanded && index >= SHOWN;
            const moodHex = drink.mood ? MOOD_COLORS[drink.mood] : MOOD_COLORS.reflect;
            return (
              <motion.li
                key={drink.id}
                {...(revealed
                  ? {
                      "data-motion": "",
                      initial: { opacity: 0, y: NUDGE },
                      animate: { opacity: 1, y: 0 },
                      transition: { duration: DUR.turn, delay: Math.min(index - SHOWN, 3) * BEAT, ease: EASE_OUT },
                    }
                  : {})}
              >
                <Link
                  href={localizePath(`/drink/${drink.id}`, locale)}
                  className="group flex min-h-14 items-center justify-between gap-3 rounded-[18px] bg-white px-4 py-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)] ring-1 ring-black/[0.035] transition-[transform,box-shadow] duration-[var(--dur-feedback)] hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-12px_rgba(0,0,0,0.1)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: moodHex }}
                    />
                    <span className="truncate font-display text-[0.9375rem] font-semibold tracking-[-0.014em] text-ink group-hover:text-link">
                      {drink.name?.[locale] ?? drink.id}
                    </span>
                  </div>
                  <ChevronRight
                    className="size-4 shrink-0 text-note/55 transition-transform duration-[var(--dur-feedback)] group-hover:translate-x-0.5 group-hover:text-link"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                </Link>
              </motion.li>
            );
          })}
        </ul>

        {hidden > 0 && (
          <button
            type="button"
            className="link mt-4 inline-flex min-h-10 items-center text-small font-medium"
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
          >
            {expanded ? less : format(more, { n: hidden })}
          </button>
        )}

        <div className="mt-8 rounded-[24px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.035] sm:p-7">
          <BackupPanel labels={backup} />
        </div>
      </div>
    </motion.section>
  );
}
