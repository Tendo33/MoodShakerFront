"use client";

import { cloneElement, type ButtonHTMLAttributes, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "default" | "secondary" | "outline" | "ghost";
type Size = "sm" | "default" | "lg" | "xl";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  render?: ReactElement<{ className?: string; children?: ReactNode }>;
}

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3.5 text-xs gap-1.5",
  default: "h-9 px-4 text-small gap-2",
  lg: "h-10 px-5 text-small gap-2",
  xl: "h-11 px-6 text-[0.9375rem] gap-2",
};

const VARIANTS: Record<Variant, string> = {
  default:
    "group/action border border-transparent bg-brand text-white hover:bg-brand-hover disabled:bg-ink/[0.08] disabled:text-ink/38 [&_[aria-hidden]]:inline-block [&_[aria-hidden]]:transition-[translate] [&_[aria-hidden]]:duration-[var(--dur-feedback)] [&_[aria-hidden]]:ease-out group-hover/action:[&_[aria-hidden]]:translate-x-0.5",
  secondary:
    "border border-black/[0.14] bg-white text-ink hover:border-black/[0.24] hover:bg-surface disabled:border-black/[0.08] disabled:bg-surface disabled:text-ink/38",
  outline:
    "border border-black/[0.14] bg-white text-ink hover:border-black/[0.24] hover:bg-surface disabled:opacity-40",
  ghost:
    "border border-transparent bg-transparent text-ink hover:bg-surface disabled:opacity-40",
};

/**
 * Self-contained Apple pill action button. Zero wrapper bloat; unified tactile
 * press scale (--dur-press) and hover response (--dur-feedback).
 */
export function Button({
  size = "xl",
  variant = "default",
  render,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const classes = cn(
    "relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-medium tracking-[-0.01em] whitespace-nowrap select-none outline-none transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.97] active:duration-[var(--dur-press)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:pointer-events-none motion-reduce:transition-none",
    SIZES[size],
    VARIANTS[variant],
    className,
  );

  if (render) {
    return cloneElement(render, {
      ...props,
      className: cn(classes, render.props.className),
      children,
    });
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
}
