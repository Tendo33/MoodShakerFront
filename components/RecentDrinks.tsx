"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useSavedDrinks } from "@/lib/client";
import { format, type Dictionary } from "@/lib/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n";
import { DEFAULT_MOOD } from "@/lib/moods";

const SHOWN = 6;

/** The private drinks this browser holds the keys to. Nothing at all until there is one. */
export function RecentDrinks({ locale, t }: { locale: Locale; t: Dictionary["home"] }) {
  const drinks = useSavedDrinks();
  const [all, setAll] = useState(false);
  if (!drinks?.length) return null;
  const hidden = drinks.length - SHOWN;

  return (
    <section aria-labelledby="yours-heading" className="paper px-(--pad) pt-20 max-[760px]:pt-14">
      <h2 id="yours-heading" className="text-[clamp(32px,4vw,56px)]">{t.yoursTitle}</h2>
      <p className="mt-1.5 text-note">{t.yoursHint}</p>
      <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-x-8">
        {(all ? drinks : drinks.slice(0, SHOWN)).map((drink) => (
          <li key={drink.id} className="border-b border-rule">
            <Link href={localizePath(`/drink/${drink.id}`, locale)} className="group flex min-h-16 items-center gap-4 py-2">
              <span aria-hidden data-mood={drink.mood ?? DEFAULT_MOOD} className="h-9 w-1.5 shrink-0 bg-field transition-[width] duration-(--dur-feedback) group-hover:w-4" />
              <span className="display min-w-0 text-[21px] leading-snug">{drink.name?.[locale] || t.pending}</span>
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <Button variant="link" size="inline" className="mt-3" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t.yoursLess : format(t.yoursMore, { n: hidden })}
        </Button>
      )}
    </section>
  );
}
