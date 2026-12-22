"use client";

import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toggleFavorite, useFavorites, type FavoriteDrink } from "@/lib/bar-store";
import type { Dictionary } from "@/lib/dictionaries";
import { cn } from "@/lib/utils";

/** Keeps a drink in My Bar. The heart filling in is the confirmation. */
export function FavoriteButton({
  drink,
  t,
  compact = false,
  className,
}: {
  drink: Omit<FavoriteDrink, "savedAt">;
  t: Pick<Dictionary["bar"], "saveDrink" | "savedDrink">;
  /** Just the heart, for the menu, where the drink's name is right below. */
  compact?: boolean;
  className?: string;
}) {
  const saved = useFavorites().some((item) => item.slug === drink.slug);
  const heart = <Heart className={cn("size-5", saved && "fill-current")} strokeWidth={1.75} aria-hidden />;
  return (
    <Button
      variant={compact ? "ghost" : "quiet"}
      size={compact ? "icon" : "default"}
      aria-pressed={saved}
      aria-label={compact ? `${t.saveDrink} ${drink.name}` : undefined}
      className={className}
      onClick={() => toggleFavorite(drink)}
    >
      {heart}
      {!compact && (saved ? t.savedDrink : t.saveDrink)}
    </Button>
  );
}
