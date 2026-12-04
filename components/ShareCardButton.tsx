"use client";

import { useEffect, useId, useRef, useState, type HTMLAttributes } from "react";
import { Button } from "@/components/action-button";
import { Spinner } from "@/components/coss/spinner";
import type { Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { deliverCard, renderShareCard } from "@/lib/share-card";
import { cn } from "@/lib/utils";

interface Props {
  recipe: RecipeView;
  imageUrl: string | null;
  mood: Mood | null;
  slug: string;
  dict: Pick<Dictionary, "vocab" | "detail" | "drink">;
}

/** Generates and previews the printed menu card on public cocktail pages. */
export function ShareCardButton({ recipe, imageUrl, mood, slug, dict }: Props) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string>("");
  const [card, setCard] = useState<{ url: string; blob: Blob; filename: string; title: string } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const t = dict.drink;

  useEffect(() => {
    return () => {
      if (card) URL.revokeObjectURL(card.url);
    };
  }, [card]);

  async function openPreview() {
    if (busy) return;
    setBusy(true);
    setStatus(t.sharing);
    try {
      const publicUrl = `${window.location.host}${window.location.pathname}`;
      const blob = await renderShareCard(recipe, imageUrl, mood, dict, publicUrl);
      setCard({
        url: URL.createObjectURL(blob),
        blob,
        filename: `moodshaker-${slug}.png`,
        title: recipe.name,
      });
      setStatus("");
      dialogRef.current?.showModal();
    } catch {
      setStatus(t.actionFailed);
    } finally {
      setBusy(false);
    }
  }

  async function saveCard() {
    if (!card) return;
    try {
      const delivered = await deliverCard(card.blob, card.filename, card.title);
      if (delivered) {
        setStatus(t.shared);
        dialogRef.current?.close();
      }
    } catch {
      setStatus(t.actionFailed);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        aria-busy={busy || undefined}
        aria-label={busy ? t.sharing : t.share}
        onClick={() => void openPreview()}
      >
        <span className="inline-grid justify-items-center">
          <span
            aria-hidden
            className={cn(
              "col-start-1 row-start-1 transition-opacity duration-[var(--dur-feedback)]",
              busy ? "opacity-0 ease-in" : "opacity-100 ease-out",
            )}
          >
            {t.share}
          </span>
          <span
            aria-hidden
            className={cn(
              "col-start-1 row-start-1 inline-flex items-center gap-1.5 transition-opacity duration-[var(--dur-feedback)]",
              busy ? "opacity-100 ease-out" : "opacity-0 ease-in",
            )}
          >
            <Spinner aria-hidden role="presentation" className="size-3.5" />
            {t.sharing}
          </span>
        </span>
      </Button>
      <p role="status" aria-live="polite" className={status === t.actionFailed ? "text-small text-brand" : "sr-only"}>
        {status}
      </p>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto max-h-[90dvh] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto border border-ink/20 bg-bone p-5 text-ink backdrop:bg-ink/40"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <h2 id={titleId} className="text-lead font-medium">
          {t.sharePreview}
        </h2>
        <p className="mt-2 text-pretty text-ink/80">{t.shareHint}</p>
        {card && (
          // eslint-disable-next-line @next/next/no-img-element -- a canvas export, not a Next image
          <img
            src={card.url}
            alt={recipe.name}
            width={1080}
            height={1350}
            className="mx-auto mt-4 block h-auto max-h-[54svh] w-auto max-w-full border border-ink/10"
          />
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" autoFocus onClick={() => dialogRef.current?.close()}>
            {t.shareClose}
          </Button>
          <Button type="button" onClick={() => void saveCard()}>
            {t.shareSave}
          </Button>
        </div>
      </dialog>
    </>
  );
}
