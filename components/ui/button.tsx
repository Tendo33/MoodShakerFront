"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import type * as React from "react";
import { cn } from "@/lib/utils";

/** Ink on whatever it stands on: the room's own ink, or dark on paper. */
export const buttonVariants = cva(
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md border border-transparent text-center font-semibold transition-[background-color,color,scale] duration-(--dur-feedback) active:scale-[0.97] active:duration-(--dur-press) disabled:cursor-default disabled:opacity-55 disabled:active:scale-100 aria-disabled:opacity-55 [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  {
    variants: {
      variant: {
        default: "bg-ink text-paper hover:bg-[color-mix(in_oklab,var(--ink),var(--paper)_16%)]",
        quiet: "border-current text-ink hover:bg-ink/10",
        ghost: "text-ink hover:bg-ink/10",
        link: "underlined rounded-none text-ink",
        destructive: "bg-alert text-paper hover:bg-alert/85",
      },
      size: {
        default: "min-h-14 px-7 text-[17px] max-[760px]:px-5 leading-tight",
        sm: "min-h-11 px-4 text-[15px] leading-tight",
        icon: "size-11",
        inline: "min-h-11 px-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends useRender.ComponentProps<"button"> {
  variant?: VariantProps<typeof buttonVariants>["variant"];
  size?: VariantProps<typeof buttonVariants>["size"];
  loading?: boolean;
}

export function Button({ className, variant, size, render, children, loading = false, disabled, ...props }: ButtonProps): React.ReactElement {
  const defaultProps = {
    className: cn(buttonVariants({ size, variant }), className),
    "data-slot": "button",
    "aria-busy": loading || undefined,
    disabled: loading || disabled,
    type: render ? undefined : ("button" as const),
    children: (
      <>
        {loading && <Loader2 className="animate-spin" aria-hidden />}
        {children}
      </>
    ),
  };
  return useRender({ defaultTagName: "button", props: mergeProps<"button">(defaultProps, props), render });
}
