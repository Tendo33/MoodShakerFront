"use client";

import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useId } from "react";
import { MotionRoot } from "@/components/MotionRoot";
import { format, type Dictionary } from "@/lib/dictionaries";
import { glassLayers, glassShape, shortName } from "@/lib/glass";
import { DUR, EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

const BOX = { x: 50, y: 20, height: 450 };
/** Wide enough for the widest line across a glass; the bowl clips it. */
const ACROSS = 360;
/** How far apart two names stand, in the glass's box, before one of them may take a second line. */
const TWO_LINES = 40;

/** The glass in section, filling with whatever has been written so far. */
export function GlassDiagram({
  glass,
  items,
  labels = true,
  t,
}: {
  glass: string | null;
  items: readonly { name: string; amount: string; unit: string | null }[];
  /** Names beside the layers; dropped on narrow screens, where the list is right below. */
  labels?: boolean;
  t: Pick<Dictionary["pour"], "emptyGlass" | "inGlass" | "topUp">;
}) {
  const id = useId();
  const reduce = useReducedMotion();
  const shape = glassShape(glass);
  const layers = glassLayers(shape, items);
  const bowl = `${shape.path.split(" M")[0]} Z`;
  const names = layers.map((layer) => (layer.ml === null ? format(t.topUp, { name: shortName(layer.name) }) : shortName(layer.name)));
  /** Two lines only where the neighbours leave room for them. */
  const roomy = (index: number) => [layers[index - 1], layers[index + 1]].every((next) => !next || Math.abs(next.labelY - layers[index].labelY) >= TWO_LINES);
  // The mug needs room for its handle; every other glass fits the narrower box.
  const width = shape.kind === "mug" ? 305 : 260;
  const aspect = width / BOX.height;
  const pour = { duration: reduce ? 0 : DUR.pour, ease: EASE_OUT };

  return (
    <div className="flex size-full items-end justify-center [container-type:size]">
      <svg
        viewBox={`${BOX.x} ${BOX.y} ${width} ${BOX.height}`}
        role="img"
        aria-label={names.length ? format(t.inGlass, { items: names.join(", ") }) : t.emptyGlass}
        className="diagram shrink-0 overflow-visible"
        style={{ "--aspect": aspect, ...(!labels && { "--names": "0px" }) } as React.CSSProperties}
      >
        <defs>
          <clipPath id={`${id}bowl`}>
            <path d={bowl} />
          </clipPath>
          {/* A top-up is marked, not measured: hatched, so it never reads as an amount. */}
          <pattern id={`${id}open`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0 V14" stroke="var(--ink)" strokeWidth="1.5" strokeOpacity="0.4" />
          </pattern>
        </defs>
        <g clipPath={`url(#${id}bowl)`}>
          <MotionRoot>
            <AnimatePresence initial={false}>
              {layers.map((layer, index) => (
                <m.g key={layer.key} exit={{ opacity: 0, transition: { duration: DUR.exit } }}>
                  {/* A unit of overlap, so no seam shows between two layers; the lowest goes under the line of the glass. */}
                  <m.rect
                    x={0}
                    width={ACROSS}
                    fill={layer.tint}
                    fillOpacity={layer.ml === null ? 0.35 : 1}
                    initial={{ attrY: layer.y + layer.height, height: 0 }}
                    animate={{ attrY: layer.y, height: layer.height + (index === 0 ? 4 : 1) }}
                    transition={pour}
                  />
                  {layer.ml === null && (
                    <m.rect
                      x={0}
                      width={ACROSS}
                      fill={`url(#${id}open)`}
                      initial={{ attrY: layer.y + layer.height, height: 0 }}
                      animate={{ attrY: layer.y, height: layer.height }}
                      transition={pour}
                    />
                  )}
                  <m.line
                    x1={0}
                    x2={ACROSS}
                    stroke="var(--ink)"
                    strokeWidth={1}
                    strokeDasharray={layer.ml === null ? "7 7" : undefined}
                    initial={{ y1: layer.y + layer.height, y2: layer.y + layer.height }}
                    animate={{ y1: layer.y, y2: layer.y }}
                    transition={pour}
                  />
                </m.g>
              ))}
            </AnimatePresence>
          </MotionRoot>
        </g>
        <path d={shape.path} fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      {labels && (
        <ul aria-hidden className="diagram-names relative ms-4 hidden shrink-0 min-[761px]:block"
          style={{ "--aspect": aspect } as React.CSSProperties}>
          {layers.map((layer, index) => (
            <li
              key={layer.key}
              className="print-in absolute flex w-full items-center gap-2 text-sm leading-tight font-semibold"
              style={{ top: `${((layer.labelY - BOX.y) / BOX.height) * 100}%`, translate: "0 -50%" }}
            >
              <span className="h-px w-5 shrink-0 bg-ink" />
              <span className={cn("min-w-0", roomy(index) ? "line-clamp-2" : "line-clamp-1")}>{names[index]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
