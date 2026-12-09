"use client";

import { useId, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/** Smooth mobile filter disclosure styled in COSMOS BAR soft rounded geometry. */
export function MobileFilterDisclosure({
  label,
  activeCount,
  children,
}: {
  label: string;
  activeCount: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div className="w-full rounded-[18px] bg-surface px-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-12 w-full items-center justify-between text-small font-medium text-ink transition-[opacity,scale] duration-[var(--dur-feedback)] active:scale-[0.99]"
      >
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal className="size-3.5 text-note" strokeWidth={1.75} aria-hidden />
          <span>{label}</span>
          {activeCount > 0 && (
            <Badge className="rounded-full bg-ink px-1.5 font-mono text-[10.5px] text-white num">
              {activeCount}
            </Badge>
          )}
        </span>
        <svg viewBox="0 0 12 12" aria-hidden className="size-3 text-note">
          <line x1="1.5" y1="6" x2="10.5" y2="6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <line
            x1="6"
            y1="1.5"
            x2="6"
            y2="10.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            className="origin-center transition-[transform,opacity] duration-[var(--dur-feedback)] ease-out motion-reduce:transition-none"
            style={{
              transform: open ? "scaleY(0) rotate(90deg)" : "scaleY(1) rotate(0deg)",
              opacity: open ? 0 : 1,
            }}
          />
        </svg>
      </button>

      <div
        id={panelId}
        inert={!open}
        className="grid transition-[grid-template-rows,opacity] duration-[var(--dur-turn)] ease-out motion-reduce:transition-none"
        style={{
          gridTemplateRows: open ? "1fr" : "0fr",
          opacity: open ? 1 : 0,
        }}
        aria-hidden={!open}
      >
        <div className="overflow-hidden">
          <div className="pb-4">{children}</div>
        </div>
      </div>
    </div>
  );
}
