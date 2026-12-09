"use client";

import { useEffect, useState } from "react";
import { Check, Link2 } from "lucide-react";
import { Button } from "@/components/action-button";
import { toastManager } from "@/components/ui/toast";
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
      toastManager.add({ title: done, type: "success" });
    } catch {
      // Clipboard access can be refused; the address is still in the address bar.
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="lg"
        aria-label={copied ? done : label}
        onClick={() => void copy()}
      >
        <span className="inline-grid justify-items-center">
          <span
            aria-hidden
            className={cn(
              "col-start-1 row-start-1 inline-flex items-center gap-2 transition-[opacity,scale]",
              copied
                ? "scale-95 opacity-0 duration-[var(--dur-exit)] ease-in"
                : "scale-100 opacity-100 duration-[var(--dur-feedback)] ease-out",
            )}
          >
            <Link2 className="size-3.5 text-note" strokeWidth={1.75} />
            {label}
          </span>
          <span
            aria-hidden
            className={cn(
              "col-start-1 row-start-1 inline-flex items-center gap-2 transition-[opacity,scale]",
              copied
                ? "scale-100 opacity-100 duration-[var(--dur-feedback)] ease-out"
                : "scale-95 opacity-0 duration-[var(--dur-exit)] ease-in",
            )}
          >
            <Check className="size-3.5 text-success" strokeWidth={2.25} />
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
