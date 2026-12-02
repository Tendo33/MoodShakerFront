"use client";

import { useEffect } from "react";

/**
 * The header's hairline: a single thermal-paper rule that fades in once the
 * page has moved, so the first screen is untouched and the chrome separates
 * itself from the paper the moment it becomes chrome. Written as a data
 * attribute on the root so the rule itself stays CSS and works before hydration
 * (it simply stays out of the way until the script runs).
 */
export function ScrollRule() {
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      if (window.scrollY > 8) root.dataset.scrolled = "";
      else delete root.dataset.scrolled;
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => {
      window.removeEventListener("scroll", sync);
      delete root.dataset.scrolled;
    };
  }, []);
  return null;
}
