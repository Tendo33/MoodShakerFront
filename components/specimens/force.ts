"use client";

import { useEffect } from "react";

export type Forced = "hover" | "press" | "focus";
const PSEUDO: [RegExp, Forced][] = [
  [/(?<!\\):hover(?![\w-])/g, "hover"],
  [/(?<!\\):active(?![\w-])/g, "press"],
  [/(?<!\\):focus-visible(?![\w-])/g, "focus"],
];

/**
 * Lets an element stand still in a state only a pointer or a key can put it in.
 * The site's own rules are read back and written again with `:hover` widened to
 * `:hover or [data-force~=hover]`, so what hangs on the wall is what ships.
 */
export function useForcedStates() {
  useEffect(() => {
    const css = [...document.styleSheets]
      .flatMap((sheet) => {
        try {
          return [...sheet.cssRules];
        } catch {
          return [];
        }
      })
      .filter((rule) => !(rule instanceof CSSFontFaceRule || rule instanceof CSSPropertyRule || rule instanceof CSSKeyframesRule))
      .map((rule) => PSEUDO.reduce((text, [pseudo, state]) => text.replace(pseudo, (match) => `:is(${match}, [data-force~="${state}"])`), rule.cssText))
      .join("\n");
    const style = document.createElement("style");
    style.textContent = css;
    document.head.append(style);
    document.documentElement.dataset.wallReady = "";
    return () => style.remove();
  }, []);
}

/** A pointer is over, or pressing, an element and everything around it; the focus is on one element alone. */
export function force(target: Element, frame: Element, state: Forced) {
  if (state === "focus") return target.setAttribute("data-force", "focus");
  for (let node: Element | null = target; node && node !== frame; node = node.parentElement) node.setAttribute("data-force", state === "press" ? "hover press" : "hover");
}
