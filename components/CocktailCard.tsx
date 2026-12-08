import Link from "next/link";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Specimen } from "@/components/Specimen";
import { localizePath, type Locale } from "@/lib/i18n";
import type { DrinkSummary } from "@/lib/summaries";

/**
 * Unframed Gallery Plate cocktail tile shared across Home, Gallery, and Detail.
 * Full-bleed mineral mood pigment bay on top, hairline-ruled editorial caption
 * below — zero white card boxing, zero drop-shadow soup.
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

  return (
    <div className="group relative flex h-full flex-col">
      <Link
        href={localizePath(`/cocktail/${drink.slug}`, locale)}
        className="flex h-full flex-col transition-[scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.992] active:duration-[var(--dur-press)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
      >
        <Specimen
          src={drink.imageUrl ?? drink.thumbnailUrl}
          alt={drink.name}
          mood={drink.mood}
          transitionName={transitionName}
          sizes={sizes}
          priority={priority}
          className={aspectClass}
          badge={
            readyInBar && inBarLabel ? (
              <span
                title={inBarLabel}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-ink/15 bg-elevated/88 px-2 py-0.5 text-[11px] font-medium text-ink backdrop-blur-sm"
              >
                <span aria-hidden className="size-1.5 rounded-full bg-success" />
                <span className="max-sm:sr-only">{inBarLabel}</span>
              </span>
            ) : null
          }
        />

        <div className="mt-3.5 flex flex-1 flex-col border-t border-ink/[0.12] pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <Title className="caption min-w-0 text-balance text-ink transition-opacity duration-[var(--dur-feedback)] group-hover:opacity-70">
              {drink.name}
            </Title>
            {drink.mood && moodLabel && (
              <span className="shrink-0 text-[11px] tracking-[0.02em] text-note max-sm:hidden">
                {moodLabel}
              </span>
            )}
          </div>
          {drink.altName && drink.altName !== drink.name && (
            <p className="mt-0.5 truncate text-[0.75rem] tracking-[0.01em] text-note/85">{drink.altName}</p>
          )}
          <p className="mt-auto truncate pt-2 text-[0.75rem] text-note">{meta}</p>
        </div>
      </Link>

      <div className="absolute top-3 right-3 z-20">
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
        />
      </div>
    </div>
  );
}
