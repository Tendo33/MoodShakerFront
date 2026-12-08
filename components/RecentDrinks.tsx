"use client";

import * as motion from "motion/react-client";
import { DUR, EASE_OUT } from "@/lib/motion";
import Link from "next/link";
import { useState } from "react";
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
  const primary = drinks.slice(0, SHOWN);
  const extra = drinks.slice(SHOWN);
  const hidden = extra.length;

  const renderItem = (drink: (typeof drinks)[number]) => {
    const moodHex = drink.mood ? MOOD_COLORS[drink.mood] : MOOD_COLORS.reflect;
    return (
      <li key={drink.id}>
        <Link
          href={localizePath(`/drink/${drink.id}`, locale)}
          className="group flex min-h-14 items-center justify-between gap-3 border-r border-b border-ink/[0.12] bg-elevated/60 px-4 py-3.5 transition-[background-color,scale] duration-[var(--dur-feedback)] ease-out hover:bg-elevated active:scale-[0.99] active:duration-[var(--dur-press)]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-[1px] ring-1 ring-ink/10"
              style={{ backgroundColor: moodHex }}
            />
            <span className="truncate font-display text-[1.0625rem] font-medium text-ink transition-opacity group-hover:opacity-75">
              {drink.name?.[locale] ?? drink.id}
            </span>
          </div>
          <span aria-hidden className="arrow text-xs text-note group-hover:text-ink">
            →
          </span>
        </Link>
      </li>
    );
  };

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: DUR.feedback, ease: EASE_OUT }}
      className="border-t border-ink/[0.12] bg-canvas py-16 sm:py-24"
      aria-labelledby="yours-heading"
    >
      <div className="frame">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/[0.12] pb-5">
          <div>
            <h2 id="yours-heading" className="text-head text-ink">
              {title}
            </h2>
            <p className="mt-2 text-small text-note">{hint}</p>
          </div>
          <span className="eyebrow-mono text-note num">
            {String(drinks.length).padStart(2, "0")}
          </span>
        </div>

        <ul className="mt-6 grid grid-cols-1 border-t border-l border-ink/[0.12] sm:grid-cols-2 lg:grid-cols-4">
          {primary.map(renderItem)}
        </ul>

        {hidden > 0 && (
          <>
            <div
              className="grid transition-[grid-template-rows,opacity] duration-[var(--dur-turn)] ease-out motion-reduce:transition-none"
              style={{
                gridTemplateRows: expanded ? "1fr" : "0fr",
                opacity: expanded ? 1 : 0,
              }}
              aria-hidden={!expanded}
            >
              <div className="overflow-hidden">
                <ul className="grid grid-cols-1 border-l border-ink/[0.12] sm:grid-cols-2 lg:grid-cols-4">
                  {extra.map(renderItem)}
                </ul>
              </div>
            </div>

            <button
              type="button"
              className="link mt-4 inline-flex min-h-10 items-center text-small font-medium"
              aria-expanded={expanded}
              onClick={() => setExpanded((open) => !open)}
            >
              {expanded ? less : format(more, { n: hidden })}
            </button>
          </>
        )}

        <div className="mt-8 border border-ink/[0.12] bg-elevated p-6 sm:p-7">
          <BackupPanel labels={backup} />
        </div>
      </div>
    </motion.section>
  );
}
