"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** Coming back to a page gives the focus to the link it was left by, so the next Tab goes on from there. */
export function ReturnFocus() {
  const pathname = usePathname();
  const left = useRef(new Map<string, string>());

  useEffect(() => {
    const note = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("main a[href]");
      if (link) left.current.set(window.location.pathname, link.getAttribute("href")!);
    };
    document.addEventListener("click", note, true);
    return () => document.removeEventListener("click", note, true);
  }, []);

  useEffect(() => {
    const href = left.current.get(pathname);
    if (!href) return;
    left.current.delete(pathname);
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
