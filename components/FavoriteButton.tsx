"use client";

import { Heart } from "lucide-react";
import { toggleFavorite, useFavorites, type FavoriteDrink } from "@/lib/bar-store";
import { cn } from "@/lib/utils";

/**
 * Tactile bookmark button synced with the global My Bar store.
 */
export function FavoriteButton({
  drink,
  saveLabel,
  savedLabel,
  variant = "icon-light",
  quiet = false,
  className,
}: {
  drink: Omit<FavoriteDrink, "savedAt">;
  saveLabel: string;
  savedLabel: string;
  variant?: "icon-light" | "icon-dark" | "pill";
  quiet?: boolean;
  className?: string;
}) {
  const favorites = useFavorites();
  const saved = favorites.some((item) => item.slug === drink.slug);

  function handleClick(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    toggleFavorite(drink);
  }

  if (variant === "pill") {
    return (
      <button
        type="button"
        aria-pressed={saved}
        onClick={handleClick}
        className={cn(
          "inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[0.9375rem] font-medium transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.97]",
          saved
            ? "border-brand/40 bg-brand/10 text-ink"
            : "border-ink/15 bg-elevated text-ink hover:border-ink/35 hover:bg-surface",
          className,
        )}
      >
        <Heart
          className={cn(
            "size-4 transition-transform duration-[var(--dur-feedback)]",
            saved ? "scale-110 fill-brand text-brand" : "text-note",
          )}
          strokeWidth={1.75}
          aria-hidden
        />
        <span>{saved ? savedLabel : saveLabel}</span>
      </button>
    );
  }

  const dark = variant === "icon-dark";

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? savedLabel : saveLabel}
      onClick={handleClick}
      className={cn(
        "grid size-9 place-items-center rounded-full border transition-[background-color,border-color,color,opacity,scale] duration-[var(--dur-feedback)] ease-out active:scale-90",
        dark
          ? saved
            ? "border-brand/60 bg-brand/20 text-ivory"
            : "border-ivory/18 bg-ivory/[0.06] text-ivory/80 hover:border-ivory/35 hover:text-ivory"
          : saved
            ? "border-brand/35 bg-elevated/95 text-brand opacity-100 shadow-sm"
            : cn(
                "border-ink/10 bg-elevated/78 text-note backdrop-blur-md hover:border-ink/25 hover:bg-elevated hover:text-ink",
                quiet && "lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 hover:opacity-100",
              ),
        className,
      )}
    >
      <Heart
        className={cn("size-4 transition-transform duration-[var(--dur-feedback)]", saved && "scale-110 fill-current")}
        strokeWidth={1.75}
        aria-hidden
      />
    </button>
  );
}
