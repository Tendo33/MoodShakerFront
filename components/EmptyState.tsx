import * as motion from "motion/react-client";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Specimen } from "@/components/Specimen";
import type { Mood } from "@/lib/domain/vocabulary";
import { MOOD_COLORS } from "@/lib/moods";
import { enter, reveal } from "@/lib/motion";

export interface Suggestion {
  href: string;
  name: string;
  imageUrl: string | null;
  mood: Mood | null;
}

/** COSMOS BAR empty/dead-end state with soft rounded studio card and clean suggestions. */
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
    <div className="frame py-12 lg:py-16">
      <div className="grid items-center gap-10 rounded-[24px] bg-surface p-8 sm:p-12 lg:grid-cols-12 lg:p-14">
        <div className="lg:col-span-7">
          <motion.h1 {...enter(0)} className="title title-measure text-ink">
            {title}
          </motion.h1>
          {body && <motion.p {...enter(1)} className="measure mt-4 text-body text-note sm:text-lead">{body}</motion.p>}
          <motion.div {...enter(2)} className="mt-7 flex flex-wrap gap-3">{children}</motion.div>
        </div>
        <motion.div
          {...enter(1)}
          className="relative aspect-square w-full max-w-[15rem] justify-self-center lg:col-span-4 lg:col-start-9 lg:justify-self-end"
          style={{ "--plinth-mood": MOOD_COLORS.blue } as CSSProperties}
        >
          <Image
            src="/stages/shaker.webp"
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 240px, 70vw"
            className="specimen p-4 opacity-90"
          />
        </motion.div>
      </div>

      {suggestions.length > 0 && (
        <section className="section-gap" aria-labelledby="suggestions-heading">
          <motion.h2 {...reveal(0)} id="suggestions-heading" className="text-section text-ink">
            {suggestionsTitle}
          </motion.h2>
          <ul className="mt-6 grid grid-cols-2 gap-x-5 gap-y-9 lg:grid-cols-4">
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
                  <p className="caption mt-2.5 px-0.5 text-ink transition-opacity group-hover:opacity-70">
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
