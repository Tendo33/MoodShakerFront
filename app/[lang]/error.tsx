"use client";

import { usePathname } from "next/navigation";
import { EmptyState } from "@/components/EmptyState";
import { DEFAULT_LOCALE, localeFromPathname, type Locale } from "@/lib/i18n";
import { Button } from "@/components/action-button";

/** Minimal inline copy so the client error boundary does not bundle both full dictionaries. */
const ERROR_COPY: Record<Locale, { title: string; body: string; retry: string }> = {
  cn: { title: "吧台出了点状况", body: "再试一次；还不行的话，刷新页面。", retry: "重试" },
  en: { title: "Spilled behind the bar", body: "Try again. If it keeps happening, refresh the page.", retry: "Try again" },
};

export default function LocaleError({ reset }: { error: Error; reset: () => void }) {
  const copy = ERROR_COPY[localeFromPathname(usePathname()) ?? DEFAULT_LOCALE];

  return (
    <EmptyState title={copy.title} body={copy.body}>
      <Button type="button" onClick={reset}>
        {copy.retry}
      </Button>
    </EmptyState>
  );
}
