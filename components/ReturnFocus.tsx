"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

let returning: string | null = null;
/** For a link that says "back" and has to open the page anew. */
export const goingBack = (pathname: string) => void (returning = pathname);

/** Coming back to a page gives the focus to the link it was left by, so the next Tab goes on from there. */
export function ReturnFocus() {
  const pathname = usePathname();
  const left = useRef(new Map<string, string>());

  useEffect(() => {
    const note = (event: MouseEvent) => {
      returning = null;
      const link = (event.target as Element).closest?.("a[href]");
      if (!link) return;
      if (link.closest("main")) left.current.set(window.location.pathname, link.getAttribute("href")!);
      else left.current.delete(window.location.pathname);
    };
    const popped = () => goingBack(window.location.pathname);
    // Only Back and Forward come back to a page; a link to it opens it anew.
    document.addEventListener("click", note, true);
    window.addEventListener("popstate", popped, true);
    return () => {
      document.removeEventListener("click", note, true);
      window.removeEventListener("popstate", popped, true);
    };
  }, []);

  // With the page itself: a moment later it would undo a "back" pressed as soon as the page shows.
  useLayoutEffect(() => {
    const href = left.current.get(pathname);
    const back = returning === pathname;
    returning = null;
    if (!href || !back) return;
    // A searched menu asks for its drinks again, so the link may be a moment away.
    let tries = 20;
    const id = window.setInterval(() => {
      const link = document.querySelector<HTMLElement>(`main a[href="${CSS.escape(href)}"]`);
      if (document.activeElement === document.body) link?.focus({ preventScroll: true });
      if (link || --tries === 0 || document.activeElement !== document.body) window.clearInterval(id);
    }, 100);
    return () => window.clearInterval(id);
  }, [pathname]);
  return null;
}
