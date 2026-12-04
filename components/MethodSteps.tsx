"use client";

import * as motion from "motion/react-client";
import { useState } from "react";
import { reveal } from "@/lib/motion";

interface Step {
  stepNumber: number;
  description: string;
  tips: string | null;
}

/**
 * The method, as a card a guest can follow with wet hands: pointing at a step
 * brings it forward and quiets the others, so a glance lands on the line being
 * worked instead of on eleven neighbours. Pointer only — keyboard users tab
 * through the numbered lines and never lose one to a dimmed state.
 */
export function MethodSteps({ steps }: { steps: Step[] }) {
  const [active, setActive] = useState<number | null>(null);

  return (
    <ol className="mt-8 space-y-6" onPointerLeave={() => setActive(null)}>
      {steps.map((step) => {
        const dim = active !== null && active !== step.stepNumber;
        return (
          <motion.li
            {...reveal(step.stepNumber - 1)}
            key={step.stepNumber}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") setActive(step.stepNumber);
            }}
            className="transition-opacity duration-[var(--dur-feedback)] ease-out"
            style={{ opacity: dim ? 0.38 : 1 }}
          >
            <div className="grid grid-cols-[1.75rem_1fr] gap-x-3">
              <span
                aria-hidden
                className="flourish num text-[1.25rem] leading-none text-ink/40 transition-colors duration-[var(--dur-feedback)] ease-out"
                style={{ color: active === step.stepNumber ? "var(--color-ink)" : undefined }}
              >
                {step.stepNumber}
              </span>
              <div>
                <p className="text-pretty">{step.description}</p>
                {step.tips ? <p className="mt-2 text-pretty text-note">{step.tips}</p> : null}
              </div>
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}
