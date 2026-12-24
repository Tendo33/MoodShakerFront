"use client";

import { useEffect } from "react";

/**
 * Brings in the two whole Chinese fonts once the page is up. Declaring them takes 300 rules, seven
 * eighths of all the CSS, and in the main stylesheet they held back the first paint of every page.
 */
export function ChineseFonts() {
  useEffect(() => {
    void import("@/components/chinese-fonts").then(({ classes }) => document.documentElement.classList.add(...classes));
  }, []);
  return null;
}
