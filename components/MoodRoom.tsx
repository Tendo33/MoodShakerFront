"use client";

import Link from "next/link";
import { useEffect, useState, ViewTransition } from "react";
import { Glass, preloadGlass } from "@/components/Glass";
import { Button } from "@/components/ui/button";
import { format, type Dictionary } from "@/lib/dictionaries";
import { MOODS, type Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { DEFAULT_MOOD } from "@/lib/moods";

export type RoomDrink = { slug: string; name: string; imageUrl: string };

const SIZES = "(min-width: 761px) 40vw, 74vw";

/** Roughly how wide a word is, in average letters, so every English mood fills the same space. */
function wordWidth(word: string): number {
  let width = word.length;
  for (const letter of word) width += /[A-Z]/.test(letter) ? 0.3 : /[mw]/.test(letter) ? 0.55 : /[fijlrt]/.test(letter) ? -0.4 : 0;
  return width;
}

/** The first screen: the mood is the room. Picking another one changes all of it at once. */
export function MoodRoom({
  locale,
  drinks,
  dict,
}: {
  locale: Locale;
  drinks: Partial<Record<Mood, RoomDrink>>;
  dict: Pick<Dictionary, "home" | "options">;
}) {
  const t = dict.home;
  const [mood, setMood] = useState<Mood>(DEFAULT_MOOD);
  // The first word and glass are simply there; the ones after them arrive.
  const [changed, setChanged] = useState(false);
  const drink = drinks[mood];
  const { word, note } = dict.options.moods[mood];
  const pieces = locale === "cn" ? [...word] : [word];

  useEffect(() => {
    for (const code of MOODS) if (code !== DEFAULT_MOOD && drinks[code]) preloadGlass(drinks[code].imageUrl, SIZES);
  }, [drinks]);

  return (
    <section data-room={mood} className="room">
      <h1 className="sr-only">{t.title}</h1>
      <div className="stage" style={{ "--letters": wordWidth(word) } as React.CSSProperties}>
        <div key={mood} aria-hidden className="stage-word">
          {pieces.map((piece, index) => (
            <span key={index} className={changed ? "word-in" : undefined} style={{ "--from": index ? "40px" : "-40px" } as React.CSSProperties}>
              {piece}
            </span>
          ))}
        </div>
        {drink && (
          <ViewTransition name="glass">
            <div className="stage-glass">
              <Glass key={drink.slug} src={drink.imageUrl} alt="" sizes={SIZES} priority backed className={changed ? "drop-in" : undefined} />
            </div>
          </ViewTransition>
        )}
      </div>

      <div className="relative grid grid-cols-[1fr_auto_1fr] items-end gap-7 max-[1060px]:grid-cols-[1fr_auto] max-[760px]:grid-cols-1 max-[760px]:gap-3">
        <div aria-live="polite" className="max-w-[19em] text-lg leading-relaxed max-[760px]:max-w-none max-[760px]:text-base">
          <p className="font-semibold">{note}</p>
          {drink && (
            <p>
              <Link className="underlined" href={localizePath(`/cocktail/${drink.slug}`, locale)}>{format(t.pictured, { name: drink.name })}</Link>
            </p>
          )}
        </div>
        <div role="group" aria-label={t.moods} className="flex gap-1 max-[1060px]:col-span-full max-[1060px]:row-start-1 max-[1060px]:justify-between max-[760px]:-mx-[7px] max-[760px]:flex-wrap max-[760px]:justify-start max-[760px]:gap-0">
          {MOODS.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={code === mood}
              onClick={() => {
                setMood(code);
                setChanged(true);
              }}
              className="mood-word"
            >
              {dict.options.moods[code].label}
            </button>
          ))}
        </div>
        <Button className="justify-self-end max-[760px]:w-full" render={<Link href={`${localizePath("/questions", locale)}?mood=${mood}`} />}>
          {t.cta}
        </Button>
      </div>
    </section>
  );
}
