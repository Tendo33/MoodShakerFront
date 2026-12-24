"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LinkPending } from "@/components/LinkPending";
import { goingBack } from "@/components/ReturnFocus";
import { Button } from "@/components/ui/button";
import { localizePath, type Locale } from "@/lib/i18n";
import { cameFrom, lastMenu } from "@/lib/menu-href";

/** Back to the menu, with the filters and the search it was left with. */
export function BackToMenu({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const router = useRouter();
  const [going, go] = useTransition();
  return (
    <Button
      data-no-print
      variant="link"
      size="inline"
      className="mb-3 -mt-2"
      render={
        <Link
          href={localizePath("/gallery", locale)}
          onNavigate={(event) => {
            const last = lastMenu(locale);
            if (!last) return;
            event.preventDefault();
            // Straight from there: one step back, to the same place on the page.
            if (cameFrom(last)) router.back();
            else {
              goingBack(localizePath("/gallery", locale));
              go(() => router.push(last));
            }
          }}
        />
      }
    >
      {children}
      {going ? <span data-pending hidden /> : <LinkPending />}
    </Button>
  );
}
