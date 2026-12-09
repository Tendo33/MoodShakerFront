"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Shuffle } from "lucide-react";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Button } from "@/components/action-button";
import { MoodWheelIcon } from "@/components/BrandMark";
import { Dialog, DialogHeader, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import type { Dictionary } from "@/lib/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS, MOOD_DOTS } from "@/lib/moods";
import { DUR, EASE_OUT, swap } from "@/lib/motion";
import type { DrinkSummary } from "@/lib/summaries";

const CADENCE_MS = [65, 85, 115, 160, 220] as const;

/**
 * Interactive blind-pick modal powered by coss ui (@base-ui/react) Dialog:
 * - Interruptible decelerating shuffle (`[65, 85, 115, 160, 220]ms`)
 * - Smooth `@property --plinth-mood` optical paper wash + glass landing settle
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
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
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

  function handleOpen() {
    setOpen(true);
    pickAnother(picked?.slug);
  }

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      window.clearTimeout(timerRef.current ?? undefined);
      timerRef.current = null;
      setShuffling(false);
    }
  }

  const moodHex = picked?.mood ? MOOD_COLORS[picked.mood] : MOOD_COLORS.reflect;
  const moodDotHex = picked?.mood ? MOOD_DOTS[picked.mood] : MOOD_DOTS.reflect;

  return (
    <>
      {variant === "hero" ? (
        <button
          type="button"
          onClick={handleOpen}
          className="group/surprise inline-flex items-center gap-1.5 text-[0.84375rem] font-medium text-note transition-colors duration-[var(--dur-feedback)] hover:text-ink"
        >
          <MoodWheelIcon className="size-3.5 transition-transform duration-300 group-hover/surprise:rotate-45" />
          <span>{dict.surprise.button}</span>
        </button>
      ) : (
        <Button type="button" variant="secondary" size="default" onClick={handleOpen}>
          <MoodWheelIcon className="size-3.5" />
          <span>{dict.surprise.button}</span>
        </Button>
      )}

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogPopup
          bottomStickOnMobile
          className="max-w-[27rem] overflow-hidden rounded-[24px] border border-ink/[0.08] bg-white p-6 text-ink shadow-2xl"
        >
          <DialogHeader className="p-0 pb-4">
            <DialogTitle className="eyebrow-mono flex items-center gap-2 text-note">
              <MoodWheelIcon className="size-3.5" />
              <AnimatePresence initial={false} mode="wait">
                <motion.span key={shuffling ? "shuffling" : "settled"} {...swap()} className="inline-block">
                  {shuffling ? dict.surprise.shuffling : dict.surprise.title}
                </motion.span>
              </AnimatePresence>
            </DialogTitle>
          </DialogHeader>

          {picked && (
            <div>
              <div
                className="studio-plinth relative mx-auto aspect-[4/4.2] w-full overflow-hidden rounded-[18px]"
                style={{ "--plinth-mood": moodHex } as CSSProperties}
              >
                <span aria-hidden className="glass-shadow absolute inset-x-[26%] bottom-[12%] h-[4.5%]" />
                {picked.mood && (
                  <span className="pointer-events-none absolute top-3.5 left-3.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/88 px-3 py-1 text-[11.5px] font-medium text-ink shadow-xs backdrop-blur-md">
                    <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: moodDotHex }} />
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
                      className="specimen p-3"
                    />
                  </motion.div>
                )}
              </div>

              <div className="mt-5 text-center">
                <motion.div
                  key={picked.slug}
                  initial={reduce ? false : { opacity: 0.55 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                >
                  <p className="font-editorial text-[1.875rem] font-medium leading-tight text-ink">{picked.name}</p>
                  {picked.altName && picked.altName !== picked.name && (
                    <p className="mt-1 font-editorial text-[1.0625rem] italic text-note">{picked.altName}</p>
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
                  className="size-10 rounded-full"
                />
                {drinks.length > 1 && (
                  <Button type="button" variant="secondary" size="lg" onClick={() => pickAnother(picked.slug)}>
                    <Shuffle className="size-3.5 text-note" strokeWidth={1.75} aria-hidden />
                    {dict.surprise.again}
                  </Button>
                )}
                <Button
                  size="lg"
                  render={
                    <Link
                      href={localizePath(`/cocktail/${picked.slug}`, locale)}
                      onClick={() => handleOpenChange(false)}
                    />
                  }
                >
                  <span>{dict.surprise.open}</span>
                  <ArrowRight className="size-3.5 arrow" strokeWidth={1.75} aria-hidden />
                </Button>
              </div>
            </div>
          )}
        </DialogPopup>
      </Dialog>
    </>
  );
}
