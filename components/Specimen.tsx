import { ViewTransition } from "react";
import type { MotionProps } from "motion/react";
import * as motion from "motion/react-client";
import Image from "next/image";
import { DevelopedImage } from "@/components/DevelopedImage";
import type { Mood } from "@/lib/domain/vocabulary";
import { moodColor } from "@/lib/moods";

/**
 * A drink photographed on white, standing on the colour of the mood it was
 * poured for. `.specimen` multiplies the white away. Inside a link (`group`),
 * the glass comes forward on hover while the field stays where it is.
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
  transitionName,
  children,
}: {
  src: string | null;
  alt: string;
  mood: Mood | null;
  sizes: string;
  priority?: boolean;
  /** Fade the photograph in once it has loaded. Needs script, so only for pages rendered in the browser. */
  develop?: boolean;
  /** Accepted from callers. A shadow on these photographs would trace the file's rectangle, so it is not drawn. */
  lifted?: boolean;
  className?: string;
  /** Entrance of the whole field. The glass sits inside it, so field and drink arrive as one. */
  entrance?: MotionProps;
  /** What stands in for the photograph while it is missing, kept above it as it arrives. */
  overlay?: React.ReactNode;
  /** A shared-element name: the same drink's glass morphs from this tile to its page. */
  transitionName?: string;
  children?: React.ReactNode;
}) {
  const picture = "specimen";
  const hover = "transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-[1.03]";

  const field = (
    <motion.div
      {...entrance}
      // The field is a surface, so it crosses on the field clock when its colour
      // changes (the plinth, the gallery's empty state).
      className={`relative overflow-hidden transition-colors duration-[var(--dur-field)] ease-out ${className}`}
      style={{ backgroundColor: moodColor(mood) }}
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
      {overlay}
    </motion.div>
  );

  // A named glass is the same object on the menu and on its page: React hands it
  // to the browser's view transition, which moves and scales it between routes.
  return transitionName ? (
    <ViewTransition name={transitionName} share="morph" default="none">
      {field}
    </ViewTransition>
  ) : (
    field
  );
}
