"use client";

import { useEffect, useId, useRef, useState, type HTMLAttributes } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Loader2, Share } from "lucide-react";
import { Button } from "@/components/action-button";
import type { Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { DUR, EASE_OUT, notice } from "@/lib/motion";
import { deliverCard, renderShareCard } from "@/lib/share-card";
import { cn } from "@/lib/utils";

interface Props {
  recipe: RecipeView;
  imageUrl: string | null;
  mood: Mood | null;
  slug: string;
  dict: Pick<Dictionary, "vocab" | "detail" | "drink">;
}

/** Generates and previews the Gallery Monograph tasting card on public cocktail pages. */
export function ShareCardButton({ recipe, imageUrl, mood, slug, dict }: Props) {
  const [busy, setBusy] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [error, setError] = useState(false);
  const [card, setCard] = useState<{ url: string; blob: Blob; filename: string; title: string } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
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
      const publicUrl = `${window.location.host}${window.location.pathname}`;
      const blob = await renderShareCard(recipe, imageUrl, mood, dict, publicUrl);
      setCard({
        url: URL.createObjectURL(blob),
        blob,
        filename: `moodshaker-${slug}.png`,
        title: recipe.name,
      });
      dialogRef.current?.showModal();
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
      const delivered = await deliverCard(card.blob, card.filename, card.title);
      if (delivered) {
        setSavedFlash(true);
        dialogRef.current?.close();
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
        disabled={busy}
        className="min-h-11 px-4 text-[0.9375rem]"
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
            <Share className="size-3.5 text-note" strokeWidth={1.5} />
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
            <Check aria-hidden className="size-3.5 text-success" strokeWidth={2} />
            {t.shared}
          </span>
        </span>
      </Button>
      <p role="status" aria-live="polite" className="sr-only">
        {busy ? t.sharing : savedFlash ? t.shared : ""}
      </p>
      <AnimatePresence initial={false}>
        {error && !dialogRef.current?.open && (
          <motion.p
            key="share-error"
            role="alert"
            {...notice()}
            className="basis-full text-xs text-destructive"
          >
            {t.actionFailed}
          </motion.p>
        )}
      </AnimatePresence>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto max-h-[90dvh] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto rounded-[2px] border border-ink/20 bg-elevated p-6 text-ink shadow-[0_24px_64px_rgba(18,18,17,0.22)] backdrop:bg-night/50"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <h2 id={titleId} tabIndex={-1} autoFocus className="font-display text-[1.25rem] font-medium focus:outline-none">
          {t.sharePreview}
        </h2>
        <p className="mt-1.5 text-small text-pretty text-note">{t.shareHint}</p>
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
            className="mx-auto mt-5 block h-auto max-h-[54svh] w-auto max-w-full border border-ink/[0.12]"
          />
        )}
        <AnimatePresence initial={false}>
          {error && (
            <motion.p key="dialog-error" role="alert" {...notice()} className="mt-4 text-xs text-destructive">
              {t.actionFailed}
            </motion.p>
          )}
        </AnimatePresence>
        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <Button type="button" variant="secondary" size="lg" onClick={() => dialogRef.current?.close()}>
            {t.shareClose}
          </Button>
          <Button type="button" size="lg" onClick={() => void saveCard()}>
            {t.shareSave}
          </Button>
        </div>
      </dialog>
    </>
  );
}
