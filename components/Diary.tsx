"use client";

import { useRef, useState } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { recordDrinkMade, undoDrinkMade, saveTastingNote, saveTastingRating, useTastingLog } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import { cn } from "@/lib/utils";

/** What this guest thought of it: how often made, a rating and a note. Kept in the browser only. */
export function Diary({ drinkKey, t }: { drinkKey: string; t: Dictionary["bar"] }) {
  const entry = useTastingLog()[drinkKey];
  const made = entry?.madeCount ?? 0;
  const rating = entry?.rating ?? 0;
  /** Logged just now, and so easily taken back. */
  const [justMade, setJustMade] = useState(0);
  const log = useRef<HTMLButtonElement>(null);
  const [typing, setTyping] = useState<string | null>(null);
  const [kept, setKept] = useState<boolean | null>(null);

  return (
    <section data-no-print aria-labelledby="diary-heading" className="mt-12 border-t border-rule pt-8">
      <h2 id="diary-heading" className="text-section">{t.diary}</h2>
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button
          ref={log}
          size="sm"
          variant="quiet"
          onClick={() => {
            if (recordDrinkMade(drinkKey) !== null) setJustMade(justMade + 1);
          }}
        >
          {t.madeIt}
        </Button>
        <Stars
          rating={rating}
          t={t}
          onRate={(stars) => saveTastingRating(drinkKey, rating === stars ? undefined : stars)}
        />
        {made > 0 && <span className="num" role="status">{format(t.madeCount, { n: made })}</span>}
        {justMade > 0 && made > 0 && (
          <Button
            size="inline"
            variant="link"
            className="-ms-2"
            onClick={() => {
              if (undoDrinkMade(drinkKey) === null) return;
              setJustMade(justMade - 1);
              if (justMade === 1) log.current?.focus();
            }}
          >
            {t.undo}
          </Button>
        )}
      </div>
      <textarea
        rows={2}
        maxLength={240}
        value={typing ?? entry?.note ?? ""}
        onChange={(event) => {
          setTyping(event.target.value);
          // At once: the page may be closed on the last word.
          setKept(saveTastingNote(drinkKey, event.target.value));
        }}
        onBlur={() => kept && setTyping(null)}
        aria-label={t.diary}
        placeholder={t.notePlaceholder}
        className="field mt-3 min-h-20"
      />
      <p role="status" className="mt-1.5 -mb-6 min-h-[1lh] text-note">{kept !== null && (kept ? t.noteSaved : t.noteLost)}</p>
    </section>
  );
}

export function Stars({ rating, t, onRate }: { rating: number; t: Pick<Dictionary["bar"], "rating" | "ratingOf">; onRate?: (stars: number) => void }) {
  return (
    <fieldset className="stars -ms-2.5 flex items-center">
      <legend className="sr-only">{t.rating}</legend>
      {[1, 2, 3, 4, 5].map((stars) => (
        <button
          key={stars}
          type="button"
          aria-pressed={rating === stars}
          aria-label={format(t.ratingOf, { n: stars })}
          onClick={() => onRate?.(stars)}
          className="grid size-11 place-items-center"
        >
          <Star className={cn("size-6 transition-[fill] duration-(--dur-feedback)", stars <= rating && "fill-ink")} aria-hidden />
        </button>
      ))}
    </fieldset>
  );
}
