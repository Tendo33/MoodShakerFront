"use client";

import * as motion from "motion/react-client";
import { useReducedMotion } from "motion/react";
import { Heart } from "lucide-react";
import { toggleFavorite, useFavorites, type FavoriteDrink } from "@/lib/bar-store";
import { SPRING_TACTILE } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** Architectural bookmark toggle synced with My Bar — interruptible spring heart physics. */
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
  const reduce = useReducedMotion();

  function handleClick(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    toggleFavorite(drink);
  }

  const icon = (
    <motion.span
      initial={false}
      animate={reduce ? { scale: 1 } : { scale: saved ? [0.86, 1.18, 1] : 1 }}
      transition={reduce ? { duration: 0 } : SPRING_TACTILE}
      className="inline-flex"
    >
      <Heart
        className={cn(
          "size-3.5 transition-[fill,stroke] duration-[var(--dur-feedback)] ease-out",
          saved && "fill-current",
        )}
        strokeWidth={1.55}
        aria-hidden
      />
    </motion.span>
  );

  if (variant === "pill") {
    return (
      <button
        type="button"
        aria-pressed={saved}
        onClick={handleClick}
        className={cn(
          "inline-flex min-h-11 items-center gap-2 rounded-[2px] border px-4 text-[0.9375rem] font-medium transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.98] active:duration-[var(--dur-press)]",
          saved
            ? "border-destructive/35 bg-destructive/[0.06] text-destructive"
            : "border-ink/22 bg-elevated text-ink hover:border-ink/48 hover:bg-surface",
          className,
        )}
      >
        <span className={saved ? "text-destructive" : "text-note"}>{icon}</span>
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
        "grid size-8.5 place-items-center rounded-[2px] border transition-[background-color,border-color,color,opacity,scale] duration-[var(--dur-feedback)] ease-out active:scale-95 active:duration-[var(--dur-press)]",
        dark
          ? saved
            ? "border-destructive/50 bg-destructive/20 text-[#f87171]"
            : "border-white/18 bg-black/25 text-ivory/80 hover:border-white/40 hover:text-ivory"
          : saved
            ? "border-ink/25 bg-elevated/95 text-destructive opacity-100"
            : cn(
                "border-ink/18 bg-elevated/65 text-ink/75 backdrop-blur-sm hover:border-ink/40 hover:bg-elevated/95 hover:text-ink",
                quiet && "lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 lg:focus-visible:opacity-100 hover:opacity-100",
              ),
        className,
      )}
    >
      {icon}
    </button>
  );
}
