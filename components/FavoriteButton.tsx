"use client";

import * as motion from "motion/react-client";
import { useReducedMotion } from "motion/react";
import { Heart } from "lucide-react";
import { toggleFavorite, useFavorites, type FavoriteDrink } from "@/lib/bar-store";
import { DUR, EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** Apple tactile bookmark button with spring heart-pop state feedback synced to My Bar. */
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
      key={saved ? "saved" : "unsaved"}
      initial={false}
      animate={!reduce && saved ? { scale: [1, 1.26, 1] } : { scale: 1 }}
      transition={{ duration: DUR.feedback, ease: EASE_OUT }}
      className="inline-flex"
    >
      <Heart className={cn("size-4", saved && "fill-current")} strokeWidth={1.65} aria-hidden />
    </motion.span>
  );

  if (variant === "pill") {
    return (
      <button
        type="button"
        aria-pressed={saved}
        onClick={handleClick}
        className={cn(
          "inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[0.9375rem] font-medium transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.97] active:duration-[var(--dur-press)]",
          saved
            ? "border-[#ff3b30]/25 bg-[#ff3b30]/[0.07] text-[#d70015]"
            : "border-black/[0.14] bg-white text-ink hover:border-black/[0.24] hover:bg-surface",
          className,
        )}
      >
        <span className={saved ? "text-[#ff3b30]" : "text-note"}>{icon}</span>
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
        "grid size-9 place-items-center rounded-full transition-[background-color,color,opacity,scale,box-shadow] duration-[var(--dur-feedback)] ease-out active:scale-90 active:duration-[var(--dur-press)]",
        dark
          ? saved
            ? "bg-[#ff3b30]/20 text-[#ff453a]"
            : "bg-white/[0.1] text-white/80 hover:bg-white/[0.18] hover:text-white"
          : saved
            ? "bg-white text-[#ff3b30] opacity-100 shadow-[0_2px_10px_rgba(0,0,0,0.08)]"
            : cn(
                "bg-white/85 text-note shadow-[0_2px_8px_rgba(0,0,0,0.06)] backdrop-blur-md hover:bg-white hover:text-ink",
                quiet && "lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 hover:opacity-100",
              ),
        className,
      )}
    >
      {icon}
    </button>
  );
}
