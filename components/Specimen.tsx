import { ViewTransition, type CSSProperties } from "react";
import type { MotionProps } from "motion/react";
import * as motion from "motion/react-client";
import Image from "next/image";
import { DevelopedImage } from "@/components/DevelopedImage";
import type { Mood } from "@/lib/domain/vocabulary";
import { moodColor } from "@/lib/moods";

/**
 * Pure Apple Studio Bay for seamless cocktail photography.
 * Uses high-resolution rendering (quality=90), tight optical framing (no double
 * padding), luminous white-centered cyclorama, and a calibrated physical table
 * contact shadow that responds smoothly when hovered.
 */
export function Specimen({
  src,
  alt,
  mood,
  sizes,
  priority,
  develop,
  arched,
  className = "aspect-[4/5]",
  entrance,
  overlay,
  badge,
  action,
  transitionName,
  children,
}: {
  src: string | null;
  alt: string;
  mood: Mood | null;
  sizes: string;
  priority?: boolean;
  develop?: boolean;
  lifted?: boolean;
  arched?: boolean;
  className?: string;
  entrance?: MotionProps;
  overlay?: React.ReactNode;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  transitionName?: string;
  children?: React.ReactNode;
}) {
  const picture = "specimen scale-[1.06] p-0 sm:p-0.5";
  const hover =
    "transition-[transform,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.11]";

  const field = (
    <motion.div
      {...entrance}
      className={`studio-plinth overflow-hidden ${arched ? "rounded-[28px]" : "rounded-[24px]"} ${className}`}
      style={{ "--plinth-mood": moodColor(mood) } as CSSProperties}
    >
      {src ? (
        <>
          <span
            aria-hidden
            className="glass-shadow absolute inset-x-[20%] bottom-[8.5%] h-[5.5%]"
          />
          {develop ? (
            <DevelopedImage
              src={src}
              alt={alt}
              fill
              quality={90}
              sizes={sizes}
              priority={priority}
              className={`${picture} ${hover}`}
            />
          ) : (
            <Image
              src={src}
              alt={alt}
              fill
              quality={90}
              sizes={sizes}
              priority={priority}
              className={`${picture} ${hover}`}
            />
          )}
        </>
      ) : (
        children
      )}
      {badge ? (
        <div className="pointer-events-none absolute top-2 left-2 z-10 sm:top-3 sm:left-3">{badge}</div>
      ) : null}
      {action ? (
        <div
          className={
            arched
              ? "absolute right-4 bottom-4 z-20"
              : "absolute top-2 right-2 z-20 sm:top-3 sm:right-3"
          }
        >
          {action}
        </div>
      ) : null}
      {overlay}
    </motion.div>
  );

  return transitionName ? (
    <ViewTransition name={transitionName} share="morph" default="none">
      {field}
    </ViewTransition>
  ) : (
    field
  );
}
