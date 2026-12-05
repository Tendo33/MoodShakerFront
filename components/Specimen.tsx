import { ViewTransition, type CSSProperties } from "react";
import type { MotionProps } from "motion/react";
import * as motion from "motion/react-client";
import Image from "next/image";
import { DevelopedImage } from "@/components/DevelopedImage";
import type { Mood } from "@/lib/domain/vocabulary";
import { moodColor } from "@/lib/moods";

/**
 * Borderless luminous gallery alcove for studio cocktail photography.
 * Bright alabaster center lets multiply-blended glassware glow cleanly while
 * the mood hue blooms softly around the perimeter.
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
  const picture = "specimen p-3 sm:p-5";
  const hover = "transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-[1.05]";

  const field = (
    <motion.div
      {...entrance}
      className={`studio-plinth overflow-hidden ${arched ? "alcove-arch-light" : "rounded-[22px]"} group-hover:-translate-y-1 group-hover:shadow-[0_22px_42px_-24px_rgba(22,20,18,0.24)] ${className}`}
      style={{ "--plinth-mood": moodColor(mood) } as CSSProperties}
    >
      {src ? (
        develop ? (
          <DevelopedImage src={src} alt={alt} fill sizes={sizes} priority={priority} className={`${picture} ${hover}`} />
        ) : (
          <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={`${picture} ${hover}`} />
        )
      ) : (
        children
      )}
      {badge ? (
        <div
          className={
            arched
              ? "pointer-events-none absolute top-5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap"
              : "pointer-events-none absolute top-3 left-3 z-10"
          }
        >
          {badge}
        </div>
      ) : null}
      {action ? (
        <div className={arched ? "absolute right-4 bottom-4 z-20" : "absolute top-3 right-3 z-20"}>{action}</div>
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
