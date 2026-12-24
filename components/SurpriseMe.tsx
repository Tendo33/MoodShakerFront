"use client";

import Link from "next/link";
import { useState } from "react";
import { Shuffle } from "lucide-react";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Glass } from "@/components/Glass";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import type { Dictionary } from "@/lib/dictionaries";
import { drinkLine } from "@/lib/drink-line";
import { localizePath, type Locale } from "@/lib/i18n";
import { DEFAULT_MOOD } from "@/lib/moods";
import type { DrinkSummary } from "@/lib/summaries";

/** Picks a drink blind, from whatever the menu is showing right now. */
export function SurpriseMe({
  locale,
  drinks,
  dict,
}: {
  locale: Locale;
  drinks: DrinkSummary[];
  dict: Pick<Dictionary, "surprise" | "bar" | "options" | "vocab" | "gallery">;
}) {
  const t = dict.surprise;
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<DrinkSummary | null>(null);

  function pick() {
    const others = drinks.filter((drink) => drink.slug !== picked?.slug);
    setPicked(others[Math.floor(Math.random() * others.length)] ?? picked);
    setOpen(true);
  }

  return (
    <>
      <Button variant="ghost" size="sm" className="-me-4" onClick={pick}>
        <Shuffle aria-hidden />
        {t.button}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        {picked && (
          <DialogPopup closeLabel={dict.bar.close} mood={picked.mood ?? DEFAULT_MOOD}>
            <DialogTitle className="font-sans text-base leading-9 font-semibold">{t.title}</DialogTitle>
            <div className="mx-auto mt-4 h-[min(42svh,--spacing(85))] w-full">
              {picked.imageUrl && <Glass key={picked.slug} src={picked.imageUrl} alt="" sizes="420px" className="drop-in" />}
            </div>
            <div aria-live="polite" className="mt-5 text-center">
              <p className="display text-shelf leading-tight">{picked.name}</p>
              <p className="mt-1.5">{drinkLine(picked, dict, locale)}</p>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button size="sm" render={<Link href={localizePath(`/cocktail/${picked.slug}`, locale)} />}>{t.open}</Button>
              <Button size="sm" variant="quiet" onClick={pick}>{t.again}</Button>
              <FavoriteButton
                compact
                t={dict.bar}
                drink={{ slug: picked.slug, name: picked.name, altName: picked.altName, mood: picked.mood, baseSpirit: picked.baseSpirit, alcoholLevel: picked.alcoholLevel, imageUrl: picked.thumbnailUrl }}
              />
            </div>
          </DialogPopup>
        )}
      </Dialog>
    </>
  );
}
