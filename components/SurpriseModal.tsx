"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";
import { Shuffle, Sparkles, X } from "lucide-react";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Button } from "@/components/action-button";
import type { Dictionary } from "@/lib/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS } from "@/lib/moods";
import type { DrinkSummary } from "@/lib/summaries";

const HAS_CJK = /[\u3000-\u9fff\uf900-\ufaff]/;

/**
 * Interactive "Surprise me" blind-pick tasting modal: briskly shuffles curated
 * cocktails and unveils one in a glowing arched gallery alcove.
 */
export function SurpriseModal({
  locale,
  drinks,
  dict,
  variant = "dark",
}: {
  locale: Locale;
  drinks: DrinkSummary[];
  dict: Pick<Dictionary, "surprise" | "bar" | "options" | "vocab">;
  variant?: "dark" | "light";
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
    pickAnother(picked?.slug);
  }

  const moodHex = picked?.mood ? MOOD_COLORS[picked.mood] : MOOD_COLORS.reflect;

  return (
    <>
      <button
        type="button"
        onClick={open}
        className={
          variant === "dark"
            ? "inline-flex h-12 items-center justify-center gap-2 rounded-full border border-ivory/22 bg-ivory/[0.05] px-6 text-[0.9375rem] font-medium text-ivory transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] hover:border-ivory/45 hover:bg-ivory/[0.1] active:scale-[0.98]"
            : "inline-flex h-10 items-center justify-center gap-2 rounded-full border border-ink/15 bg-elevated px-4 text-small font-medium text-ink transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] hover:border-ink/35 hover:bg-surface active:scale-[0.98]"
        }
      >
        <Sparkles className="size-4 opacity-80" strokeWidth={1.75} aria-hidden />
        <span>{dict.surprise.button}</span>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] overflow-hidden rounded-[28px] border border-ivory/15 bg-night p-6 text-ivory shadow-2xl backdrop:bg-night/70"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="font-mono text-xs tracking-[0.14em] text-ivory/65 uppercase">
            {shuffling ? dict.surprise.shuffling : dict.surprise.title}
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={dict.surprise.close}
            className="grid size-8 place-items-center rounded-full border border-ivory/15 text-ivory/75 hover:border-ivory/35 hover:text-ivory"
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        </div>

        {picked && (
          <div className="mt-5">
            <div
              className="alcove-arch relative mx-auto aspect-[4/4.3] w-full max-w-[20rem] overflow-hidden"
              style={{ "--plinth-mood": moodHex } as CSSProperties}
            >
              {picked.mood && (
                <span className="pointer-events-none absolute top-4 left-1/2 z-10 -translate-x-1/2 rounded-full bg-elevated/80 px-3 py-1 text-xs font-medium text-ink/80 backdrop-blur-md">
                  {dict.options.moods[picked.mood].label}
                </span>
              )}
              {picked.imageUrl && (
                <Image
                  src={picked.imageUrl}
                  alt={picked.name}
                  fill
                  sizes="320px"
                  className={`specimen p-7 transition-[opacity,scale] duration-[var(--dur-feedback)] ${shuffling ? "scale-95 opacity-60" : "scale-100 opacity-100"}`}
                />
              )}
            </div>

            <div className="mt-5 text-center">
              <p className="font-display text-[1.875rem] font-medium leading-tight text-ivory">
                {picked.name}
              </p>
              {picked.altName && picked.altName !== picked.name && (
                <p
                  className={
                    HAS_CJK.test(picked.altName)
                      ? "mt-1 text-xs text-ivory/65"
                      : "flourish mt-1 text-lg text-ivory/65"
                  }
                >
                  {picked.altName}
                </p>
              )}
              <p className="mt-2 text-xs text-ivory/65">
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

            <div className="mt-6 flex items-center justify-center gap-2.5">
              <FavoriteButton
                variant="icon-dark"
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
                className="size-11"
              />
              <button
                type="button"
                onClick={() => pickAnother(picked.slug)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-ivory/20 bg-ivory/[0.06] px-4 text-small font-medium text-ivory transition-colors hover:border-ivory/40 hover:bg-ivory/[0.12]"
              >
                <Shuffle className="size-3.5" strokeWidth={1.75} aria-hidden />
                {dict.surprise.again}
              </button>
              <Button
                size="lg"
                render={
                  <Link
                    href={localizePath(`/cocktail/${picked.slug}`, locale)}
                    onClick={() => dialogRef.current?.close()}
                  />
                }
                className="h-11 border-ivory bg-ivory px-5 text-night shadow-none hover:border-surface hover:bg-surface hover:text-night"
              >
                {dict.surprise.open} →
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
