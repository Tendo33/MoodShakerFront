"use client";

import { Button as BaseButton, type ButtonProps } from "@/components/coss/button";

/**
 * Architectural pill action built on coss Button.
 * Primary actions are deep obsidian pills that step softly on hover; secondary
 * actions sit on elevated porcelain with a fine tactile hairline.
 */
export function Button({ size = "xl", variant, className, ...props }: ButtonProps) {
  const primary = variant === undefined || variant === "default";
  const secondary = variant === "secondary";

  return (
    <BaseButton
      size={size}
      variant={variant}
      className={[
        "rounded-full before:rounded-full",
        primary &&
          "group/action border-ink bg-ink px-6 text-bone shadow-[0_1px_2px_rgba(17,17,16,0.08),0_8px_20px_-10px_rgba(17,17,16,0.35)] transition-[background-color,border-color,color,scale,box-shadow] duration-[var(--dur-feedback)] ease-out hover:border-[#262522] hover:bg-[#262522] hover:text-bone hover:shadow-[0_2px_4px_rgba(17,17,16,0.1),0_12px_26px_-12px_rgba(17,17,16,0.42)] data-pressed:bg-[#262522] active:scale-[0.98] active:duration-[var(--dur-press)] motion-reduce:transition-none [&_[aria-hidden]]:inline-block [&_[aria-hidden]]:transition-[translate] [&_[aria-hidden]]:duration-[var(--dur-feedback)] [&_[aria-hidden]]:ease-out group-hover/action:[&_[aria-hidden]]:translate-x-0.5",
        secondary &&
          "border-ink/15 bg-elevated px-5 text-ink shadow-[0_1px_2px_rgba(17,17,16,0.04)] transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] ease-out hover:border-ink/32 hover:bg-surface data-pressed:bg-surface active:scale-[0.98] active:duration-[var(--dur-press)] motion-reduce:transition-none disabled:border-ink/10 disabled:bg-surface/60 disabled:text-ink/40 disabled:opacity-100",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  );
}
