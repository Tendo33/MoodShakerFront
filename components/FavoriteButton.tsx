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
  return <HeartButton saved={saved} name={drink.name} t={t} compact={compact} className={className} onClick={() => toggleFavorite(drink)} />;
}

/** The button alone, saved or not. */
export function HeartButton({ saved, name, t, compact, className, onClick }: { saved: boolean; name: string; t: Pick<Dictionary["bar"], "saveDrink" | "savedDrink">; compact: boolean; className?: string; onClick?: () => void }) {
  const heart = <Heart className={cn("size-5", saved && "fill-current")} aria-hidden />;
  return (
    <Button
      variant={compact ? "ghost" : "quiet"}
      size={compact ? "icon" : "default"}
      aria-pressed={saved}
      aria-label={compact ? `${t.saveDrink} ${name}` : undefined}
      className={className}
      onClick={onClick}
    >
      {heart}
      {!compact && (saved ? t.savedDrink : t.saveDrink)}
    </Button>
  );
}
