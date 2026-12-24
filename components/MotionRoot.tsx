"use client";

import { domAnimation, LazyMotion, MotionConfig } from "motion/react";

/**
 * Goes around every `m.*` element: brings in the half of the library that is
 * used here (no layout animation, no dragging) and honours
 * prefers-reduced-motion. Not in the layout, so a page that moves nothing
 * through it does not load it.
 */
export function MotionRoot({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
