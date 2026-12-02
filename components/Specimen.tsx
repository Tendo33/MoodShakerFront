import { ViewTransition } from "react";
import type { MotionProps } from "motion/react";
import * as motion from "motion/react-client";
import Image from "next/image";
import { DevelopedImage } from "@/components/DevelopedImage";
import type { Mood } from "@/lib/domain/vocabulary";
import { moodColor } from "@/lib/moods";

/**
 * A drink cut out on a real alpha channel, standing on the colour of the mood
 * it was poured for. The field is the page; the glass keeps its own light, so
 * a clear highball no longer takes the green of its field. Inside a link
 * (`group`), the glass comes forward on hover while the field stays where it
 * is — the depth cue is the glass's, never the colour's.
 */
export function Specimen({
  src,
  alt,
  mood,
  sizes,
  priority,
  develop,
  lifted,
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
  /** A contact shadow under the glass, for the pictures that have to read as standing on the desk. */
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
  const picture = lifted ? "specimen specimen-lifted" : "specimen";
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
