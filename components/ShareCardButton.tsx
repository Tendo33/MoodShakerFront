"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Loader2, Share } from "lucide-react";
import { Button } from "@/components/action-button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { toastManager } from "@/components/ui/toast";
import type { Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { DUR, EASE_OUT, notice } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface Props {
  recipe: RecipeView;
  imageUrl: string | null;
  mood: Mood | null;
  slug: string;
  dict: Pick<Dictionary, "vocab" | "detail" | "drink">;
}

/** Generates and previews the COSMOS BAR 1080×1350 tasting card using coss ui Dialog. */
export function ShareCardButton({ recipe, imageUrl, mood, slug, dict }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [error, setError] = useState(false);
  const [card, setCard] = useState<{ url: string; blob: Blob; filename: string; title: string } | null>(null);
  const t = dict.drink;

  useEffect(() => {
    return () => {
      if (card) URL.revokeObjectURL(card.url);
    };
  }, [card]);

  useEffect(() => {
    if (!savedFlash) return;
    const timer = window.setTimeout(() => setSavedFlash(false), 1600);
    return () => window.clearTimeout(timer);
  }, [savedFlash]);

  async function openPreview() {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      const { renderShareCard } = await import("@/lib/share-card");
      const publicUrl = `${window.location.host}${window.location.pathname}`;
      const blob = await renderShareCard(recipe, imageUrl, mood, dict, publicUrl);
      setCard({
        url: URL.createObjectURL(blob),
        blob,
        filename: `moodshaker-${slug}.png`,
        title: recipe.name,
      });
      setOpen(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function saveCard() {
    if (!card) return;
    setError(false);
    try {
      const { deliverCard } = await import("@/lib/share-card");
      const delivered = await deliverCard(card.blob, card.filename, card.title);
      if (delivered) {
        setSavedFlash(true);
        toastManager.add({ title: t.shared, type: "success" });
        setOpen(false);
      }
    } catch {
      setError(true);
    }
  }

  const labelState = busy ? "busy" : savedFlash ? "done" : "idle";

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="lg"
        disabled={busy}
        aria-busy={busy || undefined}
        aria-label={busy ? t.sharing : savedFlash ? t.shared : t.share}
        onClick={() => void openPreview()}
      >
        <span className="inline-grid justify-items-center">
          <span
            aria-hidden
            className={cn(
              "col-start-1 row-start-1 inline-flex items-center gap-2 transition-[opacity,scale]",
              labelState === "idle"
                ? "scale-100 opacity-100 duration-[var(--dur-feedback)] ease-out"
                : "scale-95 opacity-0 duration-[var(--dur-exit)] ease-in",
            )}
          >
            <Share className="size-3.5 text-note" strokeWidth={1.75} />
            {t.share}
          </span>
          <span
            aria-hidden
            className={cn(
              "col-start-1 row-start-1 inline-flex items-center gap-1.5 transition-[opacity,scale]",
              labelState === "busy"
                ? "scale-100 opacity-100 duration-[var(--dur-feedback)] ease-out"
                : "scale-95 opacity-0 duration-[var(--dur-exit)] ease-in",
            )}
          >
            <Loader2 aria-hidden className="size-3.5 animate-spin" />
            {t.sharing}
          </span>
          <span
            aria-hidden
            className={cn(
              "col-start-1 row-start-1 inline-flex items-center gap-1.5 transition-[opacity,scale]",
              labelState === "done"
                ? "scale-100 opacity-100 duration-[var(--dur-feedback)] ease-out"
                : "scale-95 opacity-0 duration-[var(--dur-exit)] ease-in",
            )}
          >
            <Check aria-hidden className="size-3.5 text-success" strokeWidth={2.25} />
            {t.shared}
          </span>
        </span>
      </Button>
      <p role="status" aria-live="polite" className="sr-only">
        {busy ? t.sharing : savedFlash ? t.shared : ""}
      </p>
      <AnimatePresence initial={false}>
        {error && !open && (
          <motion.p key="share-error" role="alert" {...notice()} className="basis-full text-xs text-destructive">
            {t.actionFailed}
          </motion.p>
        )}
      </AnimatePresence>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogPopup
          bottomStickOnMobile
          className="max-w-[28rem] overflow-hidden rounded-[24px] border border-ink/[0.08] bg-white p-6 text-ink shadow-2xl"
        >
          <DialogHeader className="p-0">
            <DialogTitle className="font-editorial text-[1.375rem] font-medium">{t.sharePreview}</DialogTitle>
            <DialogDescription className="text-small text-note">{t.shareHint}</DialogDescription>
          </DialogHeader>

          {card && (
            <motion.img
              key={card.url}
              src={card.url}
              alt={recipe.name}
              width={1080}
              height={1350}
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: DUR.feedback, ease: EASE_OUT }}
              className="mx-auto mt-5 block h-auto max-h-[54svh] w-auto max-w-full rounded-[16px] border border-ink/[0.08] shadow-sm"
            />
          )}

          <AnimatePresence initial={false}>
            {error && (
              <motion.p key="dialog-error" role="alert" {...notice()} className="mt-4 text-xs text-destructive">
                {t.actionFailed}
              </motion.p>
            )}
          </AnimatePresence>

          <DialogFooter variant="bare" className="mt-6 p-0">
            <Button type="button" variant="secondary" size="default" onClick={() => setOpen(false)}>
              {t.shareClose}
            </Button>
            <Button type="button" size="default" onClick={() => void saveCard()}>
              {t.shareSave}
            </Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </>
  );
}
