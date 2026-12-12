"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { Maximize2 } from "lucide-react";
import { Dialog, DialogDescription, DialogHeader, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipPopup, TooltipTrigger } from "@/components/ui/tooltip";
import type { Mood } from "@/lib/domain/vocabulary";
import { moodColor } from "@/lib/moods";

/** Full-resolution museum inspection dialog built on coss ui (@base-ui/react) Dialog. */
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
  const [open, setOpen] = useState(false);

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              data-no-print
              onClick={() => setOpen(true)}
              aria-label={zoomLabel}
              className="absolute right-3.5 bottom-3.5 z-20 grid size-9 place-items-center rounded-full border border-ink/[0.06] bg-white/88 text-ink/80 shadow-xs backdrop-blur-md transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 focus-visible:ring-offset-2 active:scale-95"
            />
          }
        >
          <Maximize2 className="size-3.5" strokeWidth={1.75} aria-hidden />
        </TooltipTrigger>
        <TooltipPopup side="left" sideOffset={8}>
          {zoomLabel}
        </TooltipPopup>
      </Tooltip>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogPopup
          bottomStickOnMobile
          closeProps={{ "aria-label": closeLabel }}
          className="max-w-[40rem] overflow-hidden rounded-[24px] border border-ink/[0.08] bg-white p-6 text-ink shadow-2xl"
        >
          <DialogHeader className="p-0 pb-4">
            <DialogTitle className="font-editorial text-[1.375rem] font-medium text-ink">{alt}</DialogTitle>
            {subtitle && <DialogDescription className="text-xs text-note">{subtitle}</DialogDescription>}
          </DialogHeader>

          <div
            className="studio-plinth relative mx-auto aspect-square w-full max-w-[min(30rem,calc(100dvh-13rem))] overflow-hidden rounded-[18px]"
            style={{ "--plinth-mood": moodColor(mood) } as CSSProperties}
          >
            <span aria-hidden className="glass-shadow absolute inset-x-[24%] bottom-[12%] h-[4%]" />
            <Image
              src={src}
              alt={alt}
              fill
              unoptimized
              loading="eager"
              sizes="(min-width: 768px) 512px, 90vw"
              className="specimen p-5"
            />
          </div>
        </DialogPopup>
      </Dialog>
    </>
  );
}
