"use client";

import * as motion from "motion/react-client";
import { BEAT, DUR, EASE_OUT, NUDGE } from "@/lib/motion";
import Link from "next/link";
import { useState } from "react";
import { BackupPanel } from "@/components/BackupPanel";
import { useSavedDrinks } from "@/lib/client";
import { format, type Dictionary } from "@/lib/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n";

/** Drinks this browser poured. Private, so only this browser can list them. */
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
    // This block can only be known in the browser, so it arrives after the page:
    // it fades in where it belongs rather than sliding the rest of the page down.
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: DUR.feedback, ease: EASE_OUT }}
      className="frame mt-[clamp(120px,18vh,240px)]"
      aria-labelledby="yours-heading"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 id="yours-heading" className="text-head">
          {title}
        </h2>
        <p className="text-note">{hint}</p>
      </div>
      <ul className="mt-8 flex flex-wrap gap-2">
        {visible.map((drink, index) => {
          // Only the slips that "more" reveals are new; the first eight were
          // already on the page when it faded in.
          const revealed = expanded && index >= SHOWN;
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
            {/* A slip in the stack: the number is printed, the name is written. */}
            <Link
              href={localizePath(`/drink/${drink.id}`, locale)}
              className="group flex min-h-11 items-center gap-3 border border-ink/20 px-4 py-2 transition-[border-color,background-color] duration-[var(--dur-feedback)] ease-out hover:border-ink hover:bg-surface"
            >
              <span aria-hidden className="edge num text-note">{String(index + 1).padStart(2, "0")}</span>
              <span className="text-[1.0625rem] leading-snug font-medium underline-offset-4 group-hover:underline">
                {drink.name?.[locale] ?? drink.id}
              </span>
            </Link>
            </motion.li>
          );
        })}
      </ul>
      {hidden > 0 && (
        <button
          type="button"
          className="link mt-4 inline-flex min-h-11 items-center"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? less : format(more, { n: hidden })}
        </button>
      )}
      <div className="mt-10">
        <BackupPanel labels={backup} />
      </div>
    </motion.section>
  );
}
