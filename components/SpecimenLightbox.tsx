"use client";

import Image from "next/image";
import { useId, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";
import { Maximize2, X } from "lucide-react";
import type { Mood } from "@/lib/domain/vocabulary";
import { moodColor } from "@/lib/moods";

/** Full-resolution museum inspection sheet for cocktail specimen stills. */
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
  // Keep image mounted once opened so closing the native <dialog> never flashes a blank frame.
  const [everOpened, setEverOpened] = useState(false);

  function openLightbox() {
    setEverOpened(true);
    dialogRef.current?.showModal();
    dialogRef.current?.focus({ preventScroll: true });
  }

  function closeLightbox() {
    dialogRef.current?.close();
  }

  return (
    <>
      <button
        type="button"
        data-no-print
        onClick={openLightbox}
        aria-label={zoomLabel}
        className="absolute bottom-3 left-3 z-20 grid size-8.5 place-items-center rounded-[2px] border border-ink/18 bg-elevated/65 text-ink/75 backdrop-blur-sm transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] hover:border-ink/40 hover:bg-elevated/95 hover:text-ink active:scale-95 active:duration-[var(--dur-press)]"
      >
        <Maximize2 className="size-3.5" strokeWidth={1.5} aria-hidden />
      </button>

      <dialog
        ref={dialogRef}
        tabIndex={-1}
        aria-labelledby={titleId}
        className="m-auto w-[min(42rem,calc(100vw-2rem))] overflow-hidden rounded-[2px] border border-ink/20 bg-elevated p-5 text-ink shadow-[0_32px_96px_rgba(18,18,17,0.22)] outline-none backdrop:bg-night/55 sm:p-7"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink/[0.12] pb-4">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate font-display text-[1.375rem] font-medium text-ink">
              {alt}
            </h2>
            {subtitle && <p className="mt-0.5 truncate text-xs text-note">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={closeLightbox}
            aria-label={closeLabel}
            className="grid size-8 shrink-0 place-items-center rounded-[2px] border border-ink/18 text-note transition-[border-color,color,scale] duration-[var(--dur-feedback)] hover:border-ink/45 hover:text-ink active:scale-95 active:duration-[var(--dur-press)]"
          >
            <X className="size-4" strokeWidth={1.5} />
          </button>
        </div>

        <div
          className="studio-plinth relative mx-auto mt-5 aspect-square w-full max-w-[min(32rem,calc(100dvh-13rem))] overflow-hidden rounded-[2px]"
          style={{ "--plinth-mood": moodColor(mood) } as CSSProperties}
        >
          <span aria-hidden className="glass-shadow absolute inset-x-[24%] bottom-[12%] h-[4%]" />
          {everOpened && (
            <Image
              src={src}
              alt={alt}
              fill
              unoptimized
              loading="eager"
              sizes="(min-width: 768px) 512px, 90vw"
              className="specimen p-4"
            />
          )}
        </div>
      </dialog>
    </>
  );
}
