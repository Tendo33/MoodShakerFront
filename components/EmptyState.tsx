import * as motion from "motion/react-client";
import { enter, reveal } from "@/lib/motion";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Specimen } from "@/components/Specimen";
import type { Mood } from "@/lib/domain/vocabulary";
import { MOOD_COLORS } from "@/lib/moods";

export interface Suggestion {
  href: string;
  name: string;
  imageUrl: string | null;
  mood: Mood | null;
}

/**
 * Editorial dead end: warm travertine layout with arched studio shaker alcove
 * and curated menu suggestions below.
 */
export function EmptyState({
  title,
  body,
  children,
  suggestionsTitle,
  suggestions = [],
}: {
  title: string;
  body?: string;
  children: React.ReactNode;
  suggestionsTitle?: string;
  suggestions?: Suggestion[];
}) {
  return (
    <div className="frame py-12 lg:py-18">
      <div className="grid items-center gap-10 border-b border-ink/11 pb-14 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <motion.h1 {...enter(0)} className="title title-measure">
            {title}
          </motion.h1>
          {body && <motion.p {...enter(1)} className="measure mt-5 text-lead text-note">{body}</motion.p>}
          <motion.div {...enter(2)} className="mt-8 flex flex-wrap gap-3">{children}</motion.div>
        </div>
        <motion.div
          {...enter(1)}
          className="studio-plinth alcove-arch-light relative aspect-[4/4.3] w-full max-w-[20rem] justify-self-center overflow-hidden lg:col-span-5 lg:col-start-8 lg:justify-self-end"
          style={{ "--plinth-mood": MOOD_COLORS.blue } as CSSProperties}
        >
          <Image
            src="/stages/shaker.webp"
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 34vw, 80vw"
            className="object-cover object-center"
          />
        </motion.div>
      </div>

      {suggestions.length > 0 && (
        <section className="section-gap" aria-labelledby="suggestions-heading">
          <motion.h2 {...reveal(0)} id="suggestions-heading" className="text-head">
            {suggestionsTitle}
          </motion.h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
            {suggestions.map((drink, index) => (
              <motion.li key={drink.href} {...reveal(index)}>
                <Link href={drink.href} className="group block">
                  <Specimen
                    src={drink.imageUrl}
                    alt={drink.name}
                    mood={drink.mood}
                    sizes="(min-width: 1024px) 22vw, 48vw"
                    className="aspect-[4/5]"
                  />
                  <p className="caption mt-3.5 border-t border-ink/10 pt-3 underline-offset-4 group-hover:underline">
                    {drink.name}
                  </p>
                </Link>
              </motion.li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
