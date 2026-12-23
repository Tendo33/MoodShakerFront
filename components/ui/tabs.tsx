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
        "mood-word gap-2 text-lg",
        className,
      )}
      {...props}
    />
  );
}

export function TabsPanel({ className, ...props }: TabsPrimitive.Panel.Props): React.ReactElement {
  return <TabsPrimitive.Panel className={cn("focus-visible:-outline-offset-2", className)} {...props} />;
}
