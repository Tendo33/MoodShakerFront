"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Shuffle, X } from "lucide-react";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Button } from "@/components/action-button";
import type { Dictionary } from "@/lib/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS } from "@/lib/moods";
import { DUR, EASE_OUT, swap } from "@/lib/motion";
import type { DrinkSummary } from "@/lib/summaries";

const CADENCE_MS = [65, 85, 115, 160, 220] as const;

/**
 * Interactive blind-pick tasting sheet:
 * - Interruptible decelerating shuffle (`[65, 85, 115, 160, 220]ms`)
 * - Smooth `@property --plinth-mood` pigment wash + glass landing settle
 * - Respects `prefers-reduced-motion` with an immediate single reveal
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
  const reduce = useReducedMotion();
  const [picked, setPicked] = useState<DrinkSummary | null>(null);
  const [shuffling, setShuffling] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => window.clearTimeout(timerRef.current ?? undefined), []);

  if (drinks.length === 0) return null;

  function pickAnother(excludeSlug?: string) {
    window.clearTimeout(timerRef.current ?? undefined);
    timerRef.current = null;
    const pool = drinks.length > 1 && excludeSlug ? drinks.filter((d) => d.slug !== excludeSlug) : drinks;

    if (reduce || pool.length <= 1) {
      setShuffling(false);
      setPicked(pool[Math.floor(Math.random() * pool.length)]);
      return;
    }

    setShuffling(true);
    let stepIndex = 0;
    const step = () => {
      const random = pool[Math.floor(Math.random() * pool.length)];
      setPicked(random);
      if (stepIndex < CADENCE_MS.length - 1) {
        const delay = CADENCE_MS[stepIndex];
        stepIndex += 1;
        timerRef.current = window.setTimeout(step, delay);
      } else {
        timerRef.current = null;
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

  function close() {
    window.clearTimeout(timerRef.current ?? undefined);
    timerRef.current = null;
    setShuffling(false);
    dialogRef.current?.close();
  }

  const moodHex = picked?.mood ? MOOD_COLORS[picked.mood] : MOOD_COLORS.reflect;

  return (
    <>
      <button
        type="button"
        onClick={open}
        className={
          variant === "hero"
            ? "group/surprise inline-flex min-h-11 items-center gap-2 text-small font-medium text-ink transition-[opacity,scale] duration-[var(--dur-feedback)] active:scale-[0.98] active:duration-[var(--dur-press)]"
            : "inline-flex h-10 items-center justify-center gap-2 rounded-[2px] border border-ink/22 bg-elevated px-4 text-small font-medium text-ink transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] hover:border-ink/48 hover:bg-surface active:scale-[0.98] active:duration-[var(--dur-press)]"
        }
      >
        <Shuffle className="size-3.5 text-note transition-colors group-hover/surprise:text-ink" strokeWidth={1.5} aria-hidden />
        <span className={variant === "hero" ? "link" : undefined}>{dict.surprise.button}</span>
      </button>

      <dialog
        ref={dialogRef}
        tabIndex={-1}
        aria-labelledby={titleId}
        onClose={() => {
          window.clearTimeout(timerRef.current ?? undefined);
          timerRef.current = null;
          setShuffling(false);
        }}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] overflow-hidden rounded-[2px] border border-ink/20 bg-elevated p-6 text-ink shadow-[0_24px_64px_rgba(18,18,17,0.22)] outline-none backdrop:bg-night/50"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <div className="flex items-center justify-between gap-3 border-b border-ink/[0.12] pb-4">
          <h2 id={titleId} className="eyebrow-mono text-ink">
            <AnimatePresence initial={false} mode="wait">
              <motion.span key={shuffling ? "shuffling" : "settled"} {...swap()} className="inline-block">
                {shuffling ? dict.surprise.shuffling : dict.surprise.title}
              </motion.span>
            </AnimatePresence>
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label={dict.surprise.close}
            className="grid size-8 place-items-center rounded-[2px] border border-ink/18 text-note transition-[border-color,color,scale] duration-[var(--dur-feedback)] hover:border-ink/45 hover:text-ink active:scale-95 active:duration-[var(--dur-press)]"
          >
            <X className="size-4" strokeWidth={1.5} />
          </button>
        </div>

        {picked && (
          <div className="mt-5">
            <div
              className="studio-plinth relative mx-auto aspect-[4/4.2] w-full overflow-hidden rounded-[2px]"
              style={{ "--plinth-mood": moodHex } as CSSProperties}
            >
              <span aria-hidden className="glass-shadow absolute inset-x-[26%] bottom-[13%] h-[4.5%]" />
              {picked.mood && (
                <span className="pointer-events-none absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-[2px] border border-ink/15 bg-elevated/88 px-2.5 py-1 text-[11px] font-medium text-ink backdrop-blur-sm">
                  <span aria-hidden className="size-2 rounded-[1px]" style={{ backgroundColor: moodHex }} />
                  {dict.options.moods[picked.mood].label}
                </span>
              )}
              {picked.imageUrl && (
                <motion.div
                  key={`${picked.slug}-${shuffling ? "s" : "r"}`}
                  initial={reduce || shuffling ? false : { opacity: 0.72, scale: 0.96 }}
                  animate={{ opacity: shuffling ? 0.65 : 1, scale: shuffling ? 0.95 : 1 }}
                  transition={{ duration: shuffling ? DUR.press : DUR.turn, ease: EASE_OUT }}
                  className="relative size-full"
                >
                  <Image
                    src={picked.imageUrl}
                    alt={picked.name}
                    fill
                    loading="eager"
                    quality={92}
                    sizes="400px"
                    className="specimen p-4"
                  />
                </motion.div>
              )}
            </div>

            <div className="mt-5 border-t border-ink/[0.12] pt-4 text-center">
              <motion.div
                key={picked.slug}
                initial={reduce ? false : { opacity: 0.55 }}
                animate={{ opacity: 1 }}
                transition={{ duration: DUR.feedback, ease: EASE_OUT }}
              >
                <p className="font-display text-[1.625rem] font-medium leading-tight text-ink">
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
              </motion.div>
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
                className="size-11"
              />
              {drinks.length > 1 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={() => pickAnother(picked.slug)}
                  className="min-h-11 px-4"
                >
                  <Shuffle className="size-3.5 text-note" strokeWidth={1.5} aria-hidden />
                  {dict.surprise.again}
                </Button>
              )}
              <Button
                size="lg"
                render={
                  <Link
                    href={localizePath(`/cocktail/${picked.slug}`, locale)}
                    onClick={close}
                  />
                }
                className="min-h-11 px-5"
              >
                <span>{dict.surprise.open}</span>
                <span aria-hidden className="arrow">→</span>
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
