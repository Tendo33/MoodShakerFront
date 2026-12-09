"use client";

import * as motion from "motion/react-client";
import { useReducedMotion } from "motion/react";
import { Heart } from "lucide-react";
import { toastManager } from "@/components/ui/toast";
import { toggleFavorite, useFavorites, type FavoriteDrink } from "@/lib/bar-store";
import { SPRING_TACTILE } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** COSMOS BAR frosted bookmark toggle synced with My Bar — interruptible spring heart physics. */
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
    const nextSaved = !saved;
    toggleFavorite(drink);
    toastManager.add({
      title: nextSaved ? `${savedLabel} · ${drink.name}` : `${saveLabel} · ${drink.name}`,
      type: nextSaved ? "success" : "info",
    });
  }

  const icon = (
    <motion.span
      initial={false}
      animate={reduce ? { scale: 1 } : { scale: saved ? [0.84, 1.2, 1] : 1 }}
      transition={reduce ? { duration: 0 } : SPRING_TACTILE}
      className="inline-flex"
    >
      <Heart
        className={cn(
          "size-3.5 transition-[fill,stroke] duration-[var(--dur-feedback)] ease-out",
          saved && "fill-current",
        )}
        strokeWidth={1.75}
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
          "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.97] active:duration-[var(--dur-press)]",
          saved
            ? "border-destructive/25 bg-destructive/[0.06] text-destructive"
            : "border-transparent bg-surface text-ink hover:bg-desk",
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
        "grid size-8.5 place-items-center rounded-full border transition-[background-color,border-color,color,opacity,scale,box-shadow] duration-[var(--dur-feedback)] ease-out active:scale-92 active:duration-[var(--dur-press)]",
        dark
          ? saved
            ? "border-destructive/50 bg-destructive/20 text-[#f87171]"
            : "border-white/15 bg-black/35 text-ivory/80 hover:border-white/35 hover:text-ivory"
          : saved
            ? "border-white/80 bg-white/95 text-destructive opacity-100 shadow-sm backdrop-blur-md"
            : cn(
                "border-ink/[0.06] bg-white/88 text-ink/75 shadow-xs backdrop-blur-md hover:bg-white hover:text-ink",
                quiet && "lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 lg:focus-visible:opacity-100 hover:opacity-100",
              ),
        className,
      )}
    >
      {icon}
    </button>
  );
}
