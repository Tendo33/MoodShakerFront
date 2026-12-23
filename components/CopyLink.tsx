"use client";

import { Link2 } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import type { Dictionary } from "@/lib/dictionaries";

/** Copies this page's address. Only for public pages, so the address opens nothing private. */
export function CopyLink({ t }: { t: Dictionary["detail"] }) {
  return <CopyButton icon={Link2} label={t.copyLink} copied={t.copied} failed={t.copyFailed} copy={() => navigator.clipboard.writeText(window.location.href)} />;
}
