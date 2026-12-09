import { ViewTransition, type CSSProperties } from "react";
import type { MotionProps } from "motion/react";
import * as motion from "motion/react-client";
import Image from "next/image";
import { DevelopedImage } from "@/components/DevelopedImage";
import type { Mood } from "@/lib/domain/vocabulary";
import { moodColor } from "@/lib/moods";

/**
 * COSMOS BAR Optical Studio Paper Plate for cocktail photography.
 * Seamless white stills and transparent WebPs multiply cleanly onto ultra-light
 * calibrated studio paper tints with an optical hairline rim.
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
  const picture = "specimen scale-[0.98] p-2 sm:p-2.5";
  const hover =
    "transition-[translate,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1 group-hover:scale-[1.03]";

  const field = (
    <motion.div
      {...entrance}
      className={`studio-plinth overflow-hidden rounded-[16px] group-hover:shadow-[inset_0_0_0_1px_rgba(18,18,16,0.11),0_18px_38px_-14px_rgba(18,18,16,0.11)] ${className}`}
      style={{ "--plinth-mood": moodColor(mood) } as CSSProperties}
    >
      {src ? (
        <>
          <span
            aria-hidden
            className="glass-shadow absolute inset-x-[22%] bottom-[11.5%] h-[4.5%]"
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
        <div className="absolute top-3.5 right-3.5 z-20">{action}</div>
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
