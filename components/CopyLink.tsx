"use client";

import { useEffect, useState } from "react";
import { Check, Link2 } from "lucide-react";
import { Button } from "@/components/action-button";
import { cn } from "@/lib/utils";

/** Copies this page's address. Only ever used on public pages, so the address opens nothing private. */
export function CopyLink({ label, done }: { label: string; done: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      // Clipboard access can be refused; the address is still in the address bar.
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="h-11 px-4 text-[0.9375rem]"
        aria-label={copied ? done : label}
        onClick={() => void copy()}
      >
        <span className="inline-grid justify-items-center">
          <span
            aria-hidden
            className={cn(
              "col-start-1 row-start-1 inline-flex items-center gap-2 transition-opacity duration-[var(--dur-feedback)]",
              copied ? "opacity-0 ease-in" : "opacity-100 ease-out",
            )}
          >
            <Link2 className="size-4 text-note" strokeWidth={1.65} />
            {label}
          </span>
          <span
            aria-hidden
            className={cn(
              "col-start-1 row-start-1 inline-flex items-center gap-2 transition-opacity duration-[var(--dur-feedback)]",
              copied ? "opacity-100 ease-out" : "opacity-0 ease-in",
            )}
          >
            <Check className="size-4 text-success" strokeWidth={2} />
            {done}
          </span>
        </span>
      </Button>
      <p role="status" className="sr-only">
        {copied ? done : ""}
      </p>
    </>
  );
}
