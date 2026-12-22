"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import type React from "react";
import { cn } from "@/lib/utils";

export const Tabs: typeof TabsPrimitive.Root = TabsPrimitive.Root;

/** Words in a row; the current one is inked, like the moods. */
export function TabsList({ className, ...props }: TabsPrimitive.List.Props): React.ReactElement {
  return <TabsPrimitive.List className={cn("flex gap-1", className)} {...props} />;
}

export function TabsTab({ className, ...props }: TabsPrimitive.Tab.Props): React.ReactElement {
  return (
    <TabsPrimitive.Tab
      className={cn(
        "display inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-3.5 text-[18px] whitespace-nowrap text-ink transition-[background-color,color] duration-(--dur-feedback) hover:bg-ink/10 data-active:bg-ink data-active:text-paper",
        className,
      )}
      {...props}
    />
  );
}

export function TabsPanel({ className, ...props }: TabsPrimitive.Panel.Props): React.ReactElement {
  return <TabsPrimitive.Panel className={cn("outline-none", className)} {...props} />;
}
