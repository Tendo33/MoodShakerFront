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

/** Architectural empty/dead-end view with studio shaker still and curated menu plates. */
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
    <div className="frame py-14 lg:py-20">
      <div className="grid items-center gap-10 border border-ink/[0.14] bg-elevated p-8 sm:p-12 lg:grid-cols-12 lg:p-16">
        <div className="lg:col-span-7">
          <motion.h1 {...enter(0)} className="headline title-measure text-ink">
            {title}
          </motion.h1>
          {body && <motion.p {...enter(1)} className="measure mt-5 text-lead text-note">{body}</motion.p>}
          <motion.div {...enter(2)} className="mt-8 flex flex-wrap gap-3">{children}</motion.div>
        </div>
        <motion.div
          {...enter(1)}
          className="relative aspect-square w-full max-w-[16rem] justify-self-center lg:col-span-4 lg:col-start-9 lg:justify-self-end"
          style={{ "--plinth-mood": MOOD_COLORS.blue } as CSSProperties}
        >
          <Image
            src="/stages/shaker.webp"
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 260px, 70vw"
            className="specimen p-4 opacity-90"
          />
        </motion.div>
      </div>

      {suggestions.length > 0 && (
        <section className="section-gap" aria-labelledby="suggestions-heading">
          <motion.h2 {...reveal(0)} id="suggestions-heading" className="text-head border-b border-ink/[0.12] pb-5 text-ink">
            {suggestionsTitle}
          </motion.h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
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
                  <p className="caption mt-3.5 border-t border-ink/[0.12] pt-3 text-ink transition-opacity group-hover:opacity-70">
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
