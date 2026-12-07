"use client";

import Image from "next/image";
import { useId, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";
import { Maximize2, X } from "lucide-react";
import type { Mood } from "@/lib/domain/vocabulary";
import { moodColor } from "@/lib/moods";

/**
 * Apple Store-style full-resolution studio photo lightbox for the Cocktail
 * Detail page: unobtrusive zoom trigger on the studio bay opens a pure-light
 * full-bleed inspection sheet with Esc / backdrop dismiss.
 */
export function SpecimenLightbox({
  src,
  alt,
  subtitle,
  mood,
  zoomLabel,
  closeLabel,
}: {
  src: string;
  alt: string;
  subtitle?: string;
  mood: Mood | null;
  zoomLabel: string;
  closeLabel: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);

  function openLightbox() {
    setOpen(true);
    dialogRef.current?.showModal();
    dialogRef.current?.focus({ preventScroll: true });
  }

  function closeLightbox() {
    setOpen(false);
    dialogRef.current?.close();
  }

  return (
    <>
      <button
        type="button"
        data-no-print
        onClick={openLightbox}
        aria-label={zoomLabel}
        className="absolute bottom-4 left-4 z-20 grid size-9 place-items-center rounded-full bg-white/88 text-note shadow-[0_2px_10px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.04] backdrop-blur-md transition-[background-color,color,scale,opacity] duration-[var(--dur-feedback)] hover:bg-white hover:text-ink active:scale-95"
      >
        <Maximize2 className="size-3.5" strokeWidth={1.75} aria-hidden />
      </button>

      <dialog
        ref={dialogRef}
        tabIndex={-1}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        className="m-auto w-[min(40rem,calc(100vw-2rem))] overflow-hidden rounded-[32px] border border-black/[0.08] bg-white p-5 text-ink shadow-[0_32px_96px_rgba(0,0,0,0.22)] outline-none backdrop:bg-black/45 sm:p-7"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate font-display text-[1.125rem] font-semibold tracking-[-0.018em] text-ink">
              {alt}
            </h2>
            {subtitle && <p className="mt-0.5 truncate text-xs text-note">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={closeLightbox}
            aria-label={closeLabel}
            className="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-note transition-colors hover:bg-desk hover:text-ink"
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        </div>

        <div
          className="studio-plinth relative mx-auto mt-5 aspect-square w-full max-w-[min(32rem,calc(100dvh-13rem))] overflow-hidden rounded-[24px]"
          style={{ "--plinth-mood": moodColor(mood) } as CSSProperties}
        >
          <span aria-hidden className="glass-shadow absolute inset-x-[20%] bottom-[8%] h-[5.5%]" />
          {open && (
            <Image
              src={src}
              alt={alt}
              fill
              unoptimized
              loading="eager"
              sizes="(min-width: 768px) 512px, 90vw"
              className="specimen p-2"
            />
          )}
        </div>
      </dialog>
    </>
  );
}
