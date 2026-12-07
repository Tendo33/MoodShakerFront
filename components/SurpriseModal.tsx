"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";
import { Shuffle, X } from "lucide-react";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Button } from "@/components/action-button";
import type { Dictionary } from "@/lib/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS } from "@/lib/moods";
import type { DrinkSummary } from "@/lib/summaries";

/**
 * Apple-style interactive "Surprise me" tasting sheet: briskly shuffles curated
 * cocktails and reveals one inside a crisp pure-light studio bay.
 */
export function SurpriseModal({
  locale,
  drinks,
  dict,
  variant = "hero",
}: {
  locale: Locale;
  drinks: DrinkSummary[];
  dict: Pick<Dictionary, "surprise" | "bar" | "options" | "vocab">;
  variant?: "hero" | "light";
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [picked, setPicked] = useState<DrinkSummary | null>(null);
  const [shuffling, setShuffling] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => window.clearTimeout(timerRef.current ?? undefined), []);

  if (drinks.length === 0) return null;

  function pickAnother(excludeSlug?: string) {
    const pool = drinks.length > 1 && excludeSlug ? drinks.filter((d) => d.slug !== excludeSlug) : drinks;
    setShuffling(true);
    let ticks = 0;
    const step = () => {
      ticks += 1;
      const random = pool[Math.floor(Math.random() * pool.length)];
      setPicked(random);
      if (ticks < 5) {
        timerRef.current = window.setTimeout(step, 75);
      } else {
        setShuffling(false);
      }
    };
    step();
  }

  function open() {
    dialogRef.current?.showModal();
    dialogRef.current?.focus({ preventScroll: true });
    pickAnother(picked?.slug);
  }

  const moodHex = picked?.mood ? MOOD_COLORS[picked.mood] : MOOD_COLORS.reflect;

  return (
    <>
      <button
        type="button"
        onClick={open}
        className={
          variant === "hero"
            ? "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-brand px-6 text-[0.9375rem] font-medium text-brand transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-brand hover:text-white active:scale-[0.98] max-sm:w-full"
            : "inline-flex h-10 items-center justify-center gap-2 rounded-full border border-black/[0.14] bg-white px-4 text-small font-medium text-ink transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] hover:border-black/[0.24] hover:bg-surface active:scale-[0.98]"
        }
      >
        <Shuffle className="size-3.5" strokeWidth={1.75} aria-hidden />
        <span>{dict.surprise.button}</span>
      </button>

      <dialog
        ref={dialogRef}
        tabIndex={-1}
        aria-labelledby={titleId}
        className="m-auto w-[min(27rem,calc(100vw-2rem))] overflow-hidden rounded-[28px] border border-black/[0.08] bg-white p-6 text-ink shadow-[0_24px_64px_rgba(0,0,0,0.18)] outline-none backdrop:bg-black/40"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-[0.9375rem] font-semibold tracking-[-0.015em] text-ink">
            {shuffling ? dict.surprise.shuffling : dict.surprise.title}
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={dict.surprise.close}
            className="grid size-8 place-items-center rounded-full bg-surface text-note transition-colors hover:bg-desk hover:text-ink"
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        </div>

        {picked && (
          <div className="mt-5">
            <div
              className="studio-plinth relative mx-auto aspect-[4/4.2] w-full overflow-hidden rounded-[22px]"
              style={{ "--plinth-mood": moodHex } as CSSProperties}
            >
              <span aria-hidden className="glass-shadow absolute inset-x-[22%] bottom-[8.5%] h-[5.5%]" />
              {picked.mood && (
                <span className="pointer-events-none absolute top-3.5 left-3.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/92 px-3 py-1 text-xs font-medium text-ink shadow-[0_1px_6px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.04] backdrop-blur-md">
                  <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: moodHex }} />
                  {dict.options.moods[picked.mood].label}
                </span>
              )}
              {picked.imageUrl && (
                <Image
                  src={picked.imageUrl}
                  alt={picked.name}
                  fill
                  loading="eager"
                  quality={92}
                  sizes="400px"
                  className={`specimen p-2.5 transition-[opacity,scale] duration-[var(--dur-feedback)] ${shuffling ? "scale-95 opacity-55" : "scale-100 opacity-100"}`}
                />
              )}
            </div>

            <div className="mt-5 text-center">
              <p className="font-display text-[1.625rem] font-semibold leading-tight tracking-[-0.022em] text-ink">
                {picked.name}
              </p>
              {picked.altName && picked.altName !== picked.name && (
                <p className="mt-1 text-small text-note">{picked.altName}</p>
              )}
              <p className="mt-2 text-xs text-note">
                {Array.from(
                  new Set([
                    ...spiritAndStrengthLabels(
                      picked.baseSpirit,
                      picked.alcoholLevel,
                      dict.vocab.spirits,
                      dict.vocab.alcohol,
                    ),
                    ...picked.flavorProfiles.slice(0, 2).map((f) => dict.vocab.flavors[f]),
                  ]),
                ).join(" · ")}
              </p>
            </div>

            <div className="mt-6 flex items-center justify-center gap-2">
              <FavoriteButton
                drink={{
                  slug: picked.slug,
                  name: picked.name,
                  altName: picked.altName,
                  mood: picked.mood,
                  baseSpirit: picked.baseSpirit,
                  alcoholLevel: picked.alcoholLevel,
                  imageUrl: picked.thumbnailUrl,
                }}
                saveLabel={dict.bar.saveDrink}
                savedLabel={dict.bar.savedDrink}
                className="size-11 bg-surface shadow-none hover:bg-desk"
              />
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => pickAnother(picked.slug)}
                className="h-11 px-4"
              >
                <Shuffle className="size-3.5 text-note" strokeWidth={1.75} aria-hidden />
                {dict.surprise.again}
              </Button>
              <Button
                size="lg"
                render={
                  <Link
                    href={localizePath(`/cocktail/${picked.slug}`, locale)}
                    onClick={() => dialogRef.current?.close()}
                  />
                }
                className="h-11 px-5"
              >
                {dict.surprise.open}
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
