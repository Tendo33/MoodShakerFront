"use client";

import * as motion from "motion/react-client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { BackupPanel } from "@/components/BackupPanel";
import { Badge } from "@/components/ui/badge";
import { useSavedDrinks } from "@/lib/client";
import { format, type Dictionary } from "@/lib/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_DOTS } from "@/lib/moods";
import { DUR, EASE_OUT } from "@/lib/motion";

const SHOWN = 8;

export function RecentDrinks({
  locale,
  title,
  hint,
  more,
  less,
  pendingName,
  backup,
}: {
  locale: Locale;
  title: string;
  hint: string;
  more: string;
  less: string;
  /** A pour still being made has no name yet. */
  pendingName: string;
  backup: Dictionary["backup"];
}) {
  const drinks = useSavedDrinks();
  const [expanded, setExpanded] = useState(false);
  if (!drinks || drinks.length === 0) return null;
  const primary = drinks.slice(0, SHOWN);
  const extra = drinks.slice(SHOWN);
  const hidden = extra.length;

  const renderItem = (drink: (typeof drinks)[number]) => {
    const dotHex = drink.mood ? MOOD_DOTS[drink.mood] : MOOD_DOTS.reflect;
    return (
      <li key={drink.id}>
        <Link
          href={localizePath(`/drink/${drink.id}`, locale)}
          className="group flex min-h-14 items-center justify-between gap-3 rounded-[16px] bg-surface px-4 py-3.5 transition-[background-color,transform] duration-[var(--dur-feedback)] ease-out hover:bg-desk active:scale-[0.99]"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: dotHex }}
            />
            <span className="truncate font-sans text-[0.9375rem] font-semibold text-ink transition-opacity group-hover:opacity-75">
              {drink.name?.[locale] || pendingName}
            </span>
          </div>
          <ArrowRight className="size-3.5 shrink-0 text-note arrow group-hover:text-ink" strokeWidth={1.75} aria-hidden />
        </Link>
      </li>
    );
  };

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: DUR.feedback, ease: EASE_OUT }}
      className="border-t border-ink/[0.075] bg-canvas py-12 sm:py-16"
      aria-labelledby="yours-heading"
    >
      <div className="frame">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h2 id="yours-heading" className="text-section text-ink">
              {title}
            </h2>
            <p className="mt-1.5 text-small text-note">{hint}</p>
          </div>
          <Badge variant="secondary" className="rounded-full font-mono text-xs num">
            {String(drinks.length).padStart(2, "0")}
          </Badge>
        </div>

        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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

        <div className="mt-6 rounded-[24px] bg-surface p-6 sm:p-7">
          <BackupPanel labels={backup} />
        </div>
      </div>
    </motion.section>
  );
}
