"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type React from "react";
import type { Mood } from "@/lib/domain/vocabulary";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export const Dialog: typeof DialogPrimitive.Root = DialogPrimitive.Root;

const BACKDROP =
  "fixed inset-0 z-50 bg-dark/45 transition-opacity duration-(--dur-feedback) data-ending-style:opacity-0 data-starting-style:opacity-0";

/** Level with the first line of the title. */
export function CloseButton({ label, className = "absolute end-3 top-5" }: { label: string; className?: string }) {
  return (
    <DialogPrimitive.Close aria-label={label} className={className} render={<Button size="icon" variant="ghost" />}>
      <X aria-hidden />
    </DialogPrimitive.Close>
  );
}

/** A sheet of paper in the middle of the room; on a phone it comes up from the bottom. */
export function DialogPopup({
  className,
  children,
  closeLabel,
  mood,
  ...props
}: DialogPrimitive.Popup.Props & {
  /** Leaves the close button out when absent. */
  closeLabel?: string;
  /** Stands in this mood's colour instead of on paper. */
  mood?: Mood;
}): React.ReactElement {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className={BACKDROP} />
      <DialogPrimitive.Viewport className="fixed inset-0 z-50 grid grid-rows-[1fr_auto_2fr] justify-items-center p-4 max-sm:grid-rows-[1fr_auto] max-sm:p-0 max-sm:pt-12">
        <DialogPrimitive.Popup
          data-mood={mood}
          className={cn(
            mood ? "bg-field text-ink" : "paper",
            "relative row-start-2 flex max-h-full min-h-0 w-full max-w-lg flex-col overflow-y-auto overscroll-contain rounded-md p-6 outline-none transition-[opacity,translate] duration-(--dur-feedback) data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:data-starting-style:translate-y-3 max-sm:max-w-none max-sm:rounded-b-none max-sm:pb-[max(--spacing(6),env(safe-area-inset-bottom))]",
            className,
          )}
          {...props}
        >
          {children}
          {closeLabel && <CloseButton label={closeLabel} />}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Viewport>
    </DialogPrimitive.Portal>
  );
}

/** The same paper, pinned to the right edge at full height. */
export function SheetPopup({
  className,
  children,
  closeLabel,
  ...props
}: DialogPrimitive.Popup.Props & { closeLabel: string }): React.ReactElement {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className={BACKDROP} />
      <DialogPrimitive.Viewport className="fixed inset-0 z-50 flex justify-end">
        <DialogPrimitive.Popup
          className={cn(
            "paper relative flex h-full w-full max-w-lg flex-col outline-none transition-[opacity,translate] duration-(--dur-feedback) data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:data-starting-style:translate-x-6",
            className,
          )}
          {...props}
        >
          {children}
          <CloseButton label={closeLabel} />
        </DialogPrimitive.Popup>
      </DialogPrimitive.Viewport>
    </DialogPrimitive.Portal>
  );
}

export function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props): React.ReactElement {
  return <DialogPrimitive.Title className={cn("pe-12 text-section leading-tight", className)} {...props} />;
}

export function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props): React.ReactElement {
  return <DialogPrimitive.Description className={cn("mt-2 text-note", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: React.ComponentProps<"div">): React.ReactElement {
  return <div className={cn("mt-7 flex flex-wrap gap-3 max-sm:flex-col-reverse", className)} {...props} />;
}
