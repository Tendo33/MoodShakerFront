import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** The sizes and colours of `app/globals.css` that Tailwind does not have by itself. */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["name", "mark", "section", "shelf", "title", "page", "step", "pour"],
      color: ["field", "ink", "note", "rule", "paper", "dark", "alert", "alert-hover", "alert-press", "hover", "press", "ink-hover", "ink-press", "edge"],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
