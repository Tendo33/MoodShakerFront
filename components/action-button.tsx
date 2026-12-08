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
  sm: "min-h-8.5 px-3.5 text-xs gap-1.5",
  default: "min-h-9.5 px-4 text-small gap-2",
  lg: "min-h-10.5 px-5 text-small gap-2",
  xl: "min-h-11.5 px-6 text-[0.9375rem] gap-2",
};

const VARIANTS: Record<Variant, string> = {
  default:
    "group/action border border-ink bg-ink text-elevated hover:border-brand-hover hover:bg-brand-hover disabled:border-ink/10 disabled:bg-ink/[0.08] disabled:text-ink/38",
  secondary:
    "group/action border border-ink/22 bg-elevated text-ink hover:border-ink/48 hover:bg-surface disabled:border-ink/10 disabled:bg-surface/60 disabled:text-ink/38",
  outline:
    "group/action border border-ink/22 bg-transparent text-ink hover:border-ink/50 hover:bg-ink/[0.04] disabled:opacity-40",
  ghost:
    "group/action border border-transparent bg-transparent text-ink hover:bg-ink/[0.05] disabled:opacity-40",
};

/**
 * Architectural gallery action button: sharp 2px geometry, obsidian ink primary
 * fill, crisp 1px hairline secondary frames, synchronized press/hover clock.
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
    "relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-[2px] font-medium tracking-[0.01em] whitespace-nowrap select-none outline-none transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.98] active:duration-[var(--dur-press)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none motion-reduce:transition-none",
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
