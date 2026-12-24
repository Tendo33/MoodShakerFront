"use client";

import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** One line to search with. The ring goes around all of it, glass and cross included. */
export function SearchField({ clear, onClear, className, ...props }: React.ComponentProps<"input"> & {
  /** What the cross says; without it there is no cross. */
  clear?: string;
  onClear?: () => void;
}) {
  return (
    <div className={cn("flex min-h-11 min-w-0 cursor-text items-center gap-2.5 rounded-md", className)} onClick={(event) => event.currentTarget.querySelector("input")?.focus()}>
      <Search className="size-5 shrink-0" aria-hidden />
      <input {...props} className="min-h-11 w-full min-w-0 outline-none placeholder:text-note [&::-webkit-search-cancel-button]:hidden" />
      {clear && (
        // Always there, so what is typed does not get narrower at the first letter.
        <Button size="icon" variant="ghost" aria-label={clear} onClick={onClear} className={cn(!props.value && "invisible")}>
          <X aria-hidden />
        </Button>
      )}
    </div>
  );
}
