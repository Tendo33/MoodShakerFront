import { ViewTransition, type CSSProperties } from "react";
import type { MotionProps } from "motion/react";
import * as motion from "motion/react-client";
import Image from "next/image";
import { DevelopedImage } from "@/components/DevelopedImage";
import type { Mood } from "@/lib/domain/vocabulary";
import { moodColor } from "@/lib/moods";

/**
 * Architectural Mineral Pigment Bay for studio cocktail photography.
 * Seamless white stills multiply directly onto the calibrated mood pigment field,
 * eliminating white card frames and letting liquid translucency shine cleanly.
 */
export function Specimen({
  src,
  alt,
  mood,
  sizes,
  priority,
  develop,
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
  const picture = "specimen scale-[0.92] p-3 sm:p-4";
  const hover =
    "transition-[translate,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1.5 group-hover:scale-[0.96]";

  const field = (
    <motion.div
      {...entrance}
      className={`studio-plinth overflow-hidden rounded-[2px] ${className}`}
      style={{ "--plinth-mood": moodColor(mood) } as CSSProperties}
    >
      {src ? (
        <>
          <span
            aria-hidden
            className="glass-shadow absolute inset-x-[26%] bottom-[13.5%] h-[4%]"
          />
          {develop ? (
            <DevelopedImage
              src={src}
              alt={alt}
              fill
              quality={92}
              sizes={sizes}
              priority={priority}
              className={`${picture} ${hover}`}
            />
          ) : (
            <Image
              src={src}
              alt={alt}
              fill
              quality={92}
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
        <div className="pointer-events-none absolute top-3 left-3 z-10">{badge}</div>
      ) : null}
      {action ? (
        <div className="absolute right-3 bottom-3 z-20">{action}</div>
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
