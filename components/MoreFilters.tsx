"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

/** The menu's finer filters, folded away until one is chosen; after that it is the guest who folds them. */
export function MoreFilters({ label, chosen, count = "", children }: {
  label: string;
  chosen: string;
  /** On a phone the open filters push the drinks off the screen; how many are left is said here. */
  count?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(chosen !== "");
  return (
    <details className="group mt-3" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="-ms-2.5 inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 ps-1.5 pe-3 font-semibold transition-colors duration-(--dur-feedback) hover:bg-hover active:bg-press [&::-webkit-details-marker]:hidden">
        <ChevronDown className="size-5 transition-transform duration-(--dur-feedback) group-open:rotate-180" aria-hidden />
        <span>{label}{chosen}{chosen && count && <span className="num font-normal min-[761px]:hidden">{count}</span>}</span>
      </summary>
      {children}
    </details>
  );
}
