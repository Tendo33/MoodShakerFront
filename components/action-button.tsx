"use client";

import { Button as CossButton, type ButtonProps as CossButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ButtonProps = CossButtonProps;

/**
 * COSMOS BAR pill action button built on coss ui (@base-ui/react) Button.
 * Preserves automatic 44px coarse-pointer touch targets, focus rings, specular
 * highlights, and Base UI `render` composition while applying our pill silhouette.
 */
export function Button({
  size = "xl",
  variant = "default",
  className,
  ...props
}: ButtonProps) {
  return (
    <CossButton
      size={size}
      variant={variant}
      className={cn(
        "group/action rounded-full before:rounded-full active:scale-[0.97] active:duration-[var(--dur-press)] transition-[background-color,border-color,color,box-shadow,transform] duration-[var(--dur-feedback)] ease-out",
        size === "xl" && "h-11 px-6 text-sm sm:h-11 sm:px-6 sm:text-[0.9375rem]",
        size === "lg" && "h-10 px-5 text-sm sm:h-10 sm:px-5",
        size === "default" && "h-9.5 px-4.5 text-[0.84375rem] sm:h-9 sm:px-4.5",
        size === "sm" && "h-8 px-3.5 text-xs sm:h-8 sm:px-3.5",
        variant === "default" &&
          "disabled:opacity-100 disabled:border-transparent disabled:bg-surface disabled:text-ink/35 disabled:shadow-none disabled:inset-shadow-none",
        variant === "secondary" && "bg-surface text-ink hover:bg-desk",
        variant === "outline" && "border-ink/12 bg-white text-ink hover:bg-surface/80",
        className,
      )}
      {...props}
    />
  );
}
