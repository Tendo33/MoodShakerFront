"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/action-button";
import { cn } from "@/lib/utils";

/** Copies this page's address. Only ever used on public pages, so the address opens nothing private. */
export function CopyLink({ label, done }: { label: string; done: string }) {
  const [copied, setCopied] = useState(false);

  // The confirmation holds long enough to be read, then the button returns to its label.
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
      {/* Both labels share one cell: the button is as wide as the longer one and
          the swap is a crossfade, so the row never reflows. The spans are hidden
          from the accessibility tree and the name is said once on the button;
          the live region below is the one announcement of the change. */}
      <Button
        type="button"
        variant="secondary"
        aria-label={copied ? done : label}
        onClick={() => void copy()}
      >
        <span className="inline-grid justify-items-center">
          <span
            aria-hidden
            className={cn(
              "col-start-1 row-start-1 transition-opacity duration-[var(--dur-feedback)]",
              copied ? "opacity-0 ease-in" : "opacity-100 ease-out",
            )}
          >
            {label}
          </span>
          <span
            aria-hidden
            className={cn(
              "col-start-1 row-start-1 transition-opacity duration-[var(--dur-feedback)]",
              copied ? "opacity-100 ease-out" : "opacity-0 ease-in",
            )}
          >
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
