import Link from "next/link";
import { Check } from "lucide-react";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Specimen } from "@/components/Specimen";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS } from "@/lib/moods";
import type { DrinkSummary } from "@/lib/summaries";

/**
 * Unified pure-white Apple Store cocktail tile shared across Home, Gallery,
 * and Detail "More drinks". FavoriteButton is a sibling overlay (never nested
 * inside `<Link>`), keeping interactive HTML semantics 100% valid.
 */
export function CocktailCard({
  drink,
  locale,
  meta,
  moodLabel,
  readyInBar = false,
  inBarLabel,
  saveLabel,
  savedLabel,
  priority = false,
  sizes = "(min-width: 1024px) 24vw, (min-width: 768px) 32vw, 48vw",
  aspectClass = "aspect-[4/5]",
  titleAs = "h2",
  transitionName,
}: {
  drink: DrinkSummary;
  locale: Locale;
  meta: string;
  moodLabel?: string;
  readyInBar?: boolean;
  inBarLabel?: string;
  saveLabel: string;
  savedLabel: string;
  priority?: boolean;
  sizes?: string;
  aspectClass?: string;
  titleAs?: "h2" | "h3" | "p";
  transitionName?: string;
}) {
  const Title = titleAs;
  const moodHex = drink.mood ? MOOD_COLORS[drink.mood] : MOOD_COLORS.reflect;

  return (
    <div className="group relative flex h-full flex-col rounded-[26px] bg-white p-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.035] transition-transform duration-[var(--dur-turn)] ease-out hover:-translate-y-1 active:scale-[0.985] active:duration-[var(--dur-press)] sm:p-4">
      <Link
        href={localizePath(`/cocktail/${drink.slug}`, locale)}
        className="flex h-full flex-col rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
      >
        <Specimen
          src={drink.imageUrl ?? drink.thumbnailUrl}
          alt={drink.name}
          mood={drink.mood}
          transitionName={transitionName}
          sizes={sizes}
          priority={priority}
          className={`${aspectClass} !rounded-[18px] !shadow-none`}
          badge={
            readyInBar && inBarLabel ? (
              <span
                title={inBarLabel}
                className="inline-flex items-center gap-1 rounded-full bg-surface/95 p-1.5 text-[11px] font-medium text-ink ring-1 ring-black/[0.04] sm:px-2.5 sm:py-1"
              >
                <Check className="size-3 text-success" strokeWidth={2.2} aria-hidden />
                <span className="max-sm:sr-only">{inBarLabel}</span>
              </span>
            ) : null
          }
        />
        <div className="mt-3.5 flex flex-1 flex-col gap-0.5 px-1 pb-0.5">
          <Title className="caption w-fit text-balance text-ink transition-colors duration-[var(--dur-feedback)] group-hover:text-link">
            {drink.name}
          </Title>
          {drink.altName && drink.altName !== drink.name && (
            <p className="truncate text-[0.8125rem] text-note">{drink.altName}</p>
          )}
          <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
            <p className="truncate text-xs text-note">{meta}</p>
            {drink.mood && moodLabel && (
              <span
                title={moodLabel}
                className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-note"
              >
                <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: moodHex }} />
                <span className="max-sm:hidden">{moodLabel}</span>
              </span>
            )}
          </div>
        </div>
      </Link>

      <div className="absolute top-5.5 right-5.5 z-20 sm:top-7 sm:right-7">
        <FavoriteButton
          drink={{
            slug: drink.slug,
            name: drink.name,
            altName: drink.altName,
            mood: drink.mood,
            baseSpirit: drink.baseSpirit,
            alcoholLevel: drink.alcoholLevel,
            imageUrl: drink.imageUrl ?? drink.thumbnailUrl,
          }}
          saveLabel={saveLabel}
          savedLabel={savedLabel}
          quiet
          className="bg-surface/90 shadow-none hover:bg-desk"
        />
      </div>
    </div>
  );
}
