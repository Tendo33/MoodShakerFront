"use client";

import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/toast";
import type { Dictionary } from "@/lib/dictionaries";

/** Copies this page's address. Only for public pages, so the address opens nothing private. */
export function CopyLink({ t }: { t: Dictionary["detail"] }) {
  return (
    <Button
      size="sm"
      variant="quiet"
      onClick={() =>
        void navigator.clipboard.writeText(window.location.href).then(
          () => toastManager.add({ title: t.copied, type: "success" }),
          () => toastManager.add({ title: t.copyFailed, type: "error" }),
        )
      }
    >
      <Link2 aria-hidden />
      {t.copyLink}
    </Button>
  );
}
