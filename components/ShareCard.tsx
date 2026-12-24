"use client";

import { useEffect, useRef, useState } from "react";
import { Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogFooter, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { toastManager } from "@/components/ui/toast";
import type { Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe-view";
import type { Mood } from "@/lib/domain/vocabulary";

/** Draws the drink as a card to keep or send, shown before it is saved. */
export function ShareCard({
  recipe,
  imageUrl,
  mood,
  name,
  publicPath,
  dict,
}: {
  recipe: RecipeView;
  imageUrl: string | null;
  mood: Mood | null;
  /** Of the file. */
  name: string;
  /** Printed on the card when the drink has a public page. */
  publicPath: string | null;
  dict: Pick<Dictionary, "vocab" | "drink" | "bar">;
}) {
  const t = dict.drink;
  const button = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<{ url: string; blob: Blob } | null>(null);
  useEffect(() => () => { if (card) URL.revokeObjectURL(card.url); }, [card]);
  const failed = () => toastManager.add({ title: t.actionFailed, type: "error" });

  async function draw() {
    setBusy(true);
    try {
      const { renderShareCard } = await import("@/lib/share-card");
      const blob = await renderShareCard(recipe, imageUrl, mood, dict, publicPath && `${window.location.host}${publicPath}`);
      setCard({ url: URL.createObjectURL(blob), blob });
      setOpen(true);
    } catch {
      failed();
    }
    setBusy(false);
  }

  async function save() {
    if (!card) return;
    try {
      const { deliverCard } = await import("@/lib/share-card");
      if (await deliverCard(card.blob, `moodshaker-${name}.png`, recipe.name)) {
        toastManager.add({ title: t.shared, type: "success" });
        setOpen(false);
      }
    } catch {
      failed();
    }
  }

  return (
    <>
      <Button ref={button} size="sm" variant="quiet" loading={busy} onClick={() => void draw()}>
        <Share aria-hidden />
        {t.share}
        {busy && <span role="status" className="sr-only">{t.sharing}</span>}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        {/* The button was disabled while drawing, so the focus has to be sent back to it by name. */}
        <DialogPopup finalFocus={button} closeLabel={dict.bar.close}>
          <DialogTitle>{t.sharePreview}</DialogTitle>
          <DialogDescription>{t.shareHint}</DialogDescription>
          {card && (
            // eslint-disable-next-line @next/next/no-img-element -- a blob drawn in this tab
            <img src={card.url} alt={recipe.name} width={1080} height={1350} className="mx-auto mt-5 block h-auto max-h-[54svh] w-auto max-w-full outline outline-rule" />
          )}
          <DialogFooter>
            <Button onClick={() => void save()}>{t.shareSave}</Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </>
  );
}
