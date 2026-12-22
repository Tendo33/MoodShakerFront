import { ShelfGlass } from "@/components/ShelfGlass";
import type { Mood } from "@/lib/domain/vocabulary";

export interface Suggestion {
  href: string;
  name: string;
  imageUrl: string | null;
  mood: Mood | null;
  glass: string;
}

/** A page with nothing to show but why, and where to go from here. */
export function Notice({
  title,
  body,
  children,
  suggestionsTitle,
  suggestions = [],
  room,
  alert = false,
}: {
  title: string;
  body?: string;
  children?: React.ReactNode;
  suggestionsTitle?: string;
  suggestions?: Suggestion[];
  room?: Mood | null;
  /** Announced at once: something the guest was waiting for did not happen. */
  alert?: boolean;
}) {
  return (
    <div className="px-(--pad) pt-32 pb-16 max-[760px]:pt-24" data-room={room ?? undefined}>
      <div role={alert ? "alert" : undefined}>
        <h1 tabIndex={-1} className="max-w-[14em] text-[clamp(38px,5.6vw,80px)] outline-none">{title}</h1>
        {body && <p className="mt-4 max-w-[34em] text-lg">{body}</p>}
      </div>
      {children && <div className="mt-8 flex flex-wrap items-center gap-3">{children}</div>}
      {suggestions.length > 0 && (
        <section aria-labelledby="suggestions-heading" className="mt-20">
          <h2 id="suggestions-heading" className="text-[28px]">{suggestionsTitle}</h2>
          <ul className="shelf shelf-even mt-2">
            {suggestions.map((drink) => (
              <ShelfGlass key={drink.href} {...drink} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
