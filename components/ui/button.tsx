"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import type * as React from "react";
import { cn } from "@/lib/utils";

/** Ink on whatever it stands on: the room's own ink, or dark on paper. */
export const buttonVariants = cva(
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md border border-transparent text-center font-semibold text-balance transition-[background-color,border-color,color,scale] duration-(--dur-feedback) active:scale-[0.97] active:duration-(--dur-press) disabled:pointer-events-none disabled:opacity-55 aria-disabled:not-aria-busy:pointer-events-none aria-disabled:not-aria-busy:opacity-55 aria-busy:cursor-default aria-busy:active:scale-100 [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5",
  {
    variants: {
      variant: {
        default: "bg-ink text-paper hover:bg-ink-hover active:bg-ink-press aria-busy:bg-ink",
        quiet: "border-edge text-ink hover:bg-hover active:bg-press aria-busy:bg-transparent",
        ghost: "text-ink hover:bg-hover active:bg-press aria-busy:bg-transparent",
        link: "underlined font-medium text-ink active:scale-100",
        destructive: "bg-alert text-paper hover:bg-alert-hover active:bg-alert-press aria-busy:bg-alert",
      },
      size: {
        default: "min-h-14 px-7 py-2.5 text-lg leading-tight max-[760px]:px-5",
        sm: "min-h-11 px-4 py-2 text-sm leading-tight",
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
  /** Keeps its size, its place and the focus; the spinner stands where the words were. */
  loading?: boolean;
}

export function Button({ className, variant, size, render, children, loading = false, ...props }: ButtonProps): React.ReactElement {
  const defaultProps = {
    className: cn(buttonVariants({ size, variant }), className),
    "data-slot": "button",
    "aria-busy": loading || undefined,
    // Not `disabled`: that would throw the focus away while someone waits on it.
    "aria-disabled": loading || undefined,
    type: render ? undefined : ("button" as const),
    children: loading ? (
      <>
        <span className="inline-flex min-w-0 items-center justify-center gap-2 opacity-0">{children}</span>
        <LoaderCircle className="absolute inset-0 m-auto animate-spin" aria-hidden />
      </>
    ) : (
      children
    ),
  };
  const busy = loading ? { onClick: (event: React.MouseEvent) => event.preventDefault() } : {};
  return useRender({ defaultTagName: "button", props: mergeProps<"button">(defaultProps, { ...props, ...busy }), render });
}
