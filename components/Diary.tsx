"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { diaryNotes } from "@/components/ui/field";
import { toastManager } from "@/components/ui/toast";
import { recordDrinkMade, saveTastingNote, saveTastingRating, useTastingLog } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import { cn } from "@/lib/utils";

/** What this guest thought of it: how often made, a rating and a note. Kept in the browser only. */
export function Diary({ drinkKey, t }: { drinkKey: string; t: Dictionary["bar"] }) {
  const entry = useTastingLog()[drinkKey];
  const made = entry?.madeCount ?? 0;
  const rating = entry?.rating ?? 0;
  const [typing, setTyping] = useState<string | null>(null);

  function keepNote(note: string) {
    setTyping(null);
    if (note.trim() === (entry?.note ?? "")) return;
    saveTastingNote(drinkKey, note);
    toastManager.add({ title: t.noteSaved, type: "success" });
  }

  return (
    <section data-no-print aria-labelledby="diary-heading" className="mt-12 border-t border-rule pt-8">
      <h2 id="diary-heading" className="text-[28px]">{t.diary}</h2>
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button
          size="sm"
          variant="quiet"
          onClick={() => {
            recordDrinkMade(drinkKey);
            toastManager.add({ title: t.loggedMade, type: "success" });
          }}
        >
          {t.madeIt}
        </Button>
        {made > 0 && <span className="num" role="status">{format(t.madeCount, { n: made })}</span>}
        <Stars
          rating={rating}
          t={t}
          onRate={(stars) => {
            const cleared = rating === stars;
            saveTastingRating(drinkKey, cleared ? undefined : stars);
            toastManager.add({ title: cleared ? t.ratingCleared : format(t.ratingOf, { n: stars }), type: "info" });
          }}
        />
      </div>
      <textarea
        rows={2}
        maxLength={240}
        value={typing ?? entry?.note ?? ""}
        onChange={(event) => setTyping(event.target.value)}
        onBlur={(event) => keepNote(event.target.value)}
        aria-label={t.diary}
        placeholder={t.notePlaceholder}
        className={diaryNotes}
      />
    </section>
  );
}

export function Stars({ rating, t, onRate }: { rating: number; t: Pick<Dictionary["bar"], "rating" | "ratingOf">; onRate?: (stars: number) => void }) {
  return (
    <fieldset className="flex items-center">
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
          <Star className={cn("size-6 transition-colors duration-(--dur-feedback)", stars <= rating && "fill-ink")} aria-hidden />
        </button>
      ))}
    </fieldset>
  );
}
