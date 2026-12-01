"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/action-button";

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
      <Button type="button" variant="secondary" onClick={() => void copy()}>
        {copied ? done : label}
      </Button>
      <p role="status" className="sr-only">
        {copied ? done : ""}
      </p>
    </>
  );
}
