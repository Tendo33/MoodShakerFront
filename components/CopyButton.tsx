"use client";

import { useEffect, useState } from "react";
import { Check, Copy, type LucideIcon } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Swap } from "@/components/ui/swap";
import { toastManager } from "@/components/ui/toast";

const SAID_FOR = 2000;

/** Copies something and says so on the button itself, where the eyes already are. */
export function CopyButton({ label, copied, failed, icon: Icon = Copy, copy, ...props }: Omit<ButtonProps, "onClick" | "children"> & {
  label: string;
  copied: string;
  /** Said in a toast, which stays long enough to read. */
  failed: string;
  icon?: LucideIcon;
  copy: () => Promise<void>;
}) {
  const [state, setState] = useState<"idle" | "busy" | "copied">("idle");
  useEffect(() => {
    if (state !== "copied") return;
    const timer = window.setTimeout(() => setState("idle"), SAID_FOR);
    return () => window.clearTimeout(timer);
  }, [state]);

  return (
    <>
      <Button
        size="sm"
        variant="quiet"
        loading={state === "busy"}
        onClick={async () => {
          setState("busy");
          try {
            await copy();
            setState("copied");
          } catch {
            setState("idle");
            toastManager.add({ title: failed, type: "error" });
          }
        }}
        {...props}
      >
        <Swap turned={state === "copied"} off={<><Icon aria-hidden />{label}</>} on={<><Check aria-hidden />{copied}</>} />
      </Button>
      <span role="status" className="sr-only">{state === "copied" ? copied : ""}</span>
    </>
  );
}
