"use client";

import * as motion from "motion/react-client";
import { BEAT, DUR, EASE_OUT, NUDGE } from "@/lib/motion";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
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
      className="border-t border-ink/10 py-16 sm:py-22"
      aria-labelledby="yours-heading"
    >
      <div className="frame">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/10 pb-6">
          <div>
            <h2 id="yours-heading" className="text-head">
              {title}
            </h2>
            <p className="mt-1.5 text-small text-note">{hint}</p>
          </div>
          <span className="font-mono text-xs tracking-wider text-note num uppercase">
            {String(drinks.length).padStart(2, "0")}
          </span>
        </div>

        <ul className="mt-2 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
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
                className="border-b border-ink/10"
              >
                <Link
                  href={localizePath(`/drink/${drink.id}`, locale)}
                  className="group flex min-h-14 items-center justify-between gap-3 py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: moodHex }}
                    />
                    <span className="truncate font-display text-[1.125rem] font-medium text-ink group-hover:underline underline-offset-4">
                      {drink.name?.[locale] ?? drink.id}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-note">
                    <span aria-hidden className="font-mono text-xs num">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <ArrowUpRight className="size-3.5 transition-transform duration-[var(--dur-feedback)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={1.75} />
                  </div>
                </Link>
              </motion.li>
            );
          })}
        </ul>

        {hidden > 0 && (
          <button
            type="button"
            className="link mt-4 inline-flex min-h-11 items-center text-small font-medium"
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
          >
            {expanded ? less : format(more, { n: hidden })}
          </button>
        )}

        <div className="mt-10 border-t border-ink/10 pt-8">
          <BackupPanel labels={backup} />
        </div>
      </div>
    </motion.section>
  );
}
