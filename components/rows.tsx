import Link from "next/link";
import { SmallGlass } from "@/components/SmallGlass";
import type { Mood } from "@/lib/domain/vocabulary";
import { DEFAULT_MOOD } from "@/lib/moods";
import { cn } from "@/lib/utils";

/** A saved drink in My Bar. */
export function FavoriteRow({ href, name, line, image, mood, onClick, children, action }: {
  href: string; name: string; line: string; image: string | null; mood: Mood | null; onClick?: () => void; children?: React.ReactNode; action: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-2 border-b border-rule py-3">
      <Link href={href} onClick={onClick} className="flex min-w-0 flex-1 items-center gap-4">
        <SmallGlass src={image} mood={mood} />
        <span className="min-w-0">
          <span className="display block text-[19px] leading-snug">{name}</span>
          <span className="block text-[15px] text-note">{line}</span>
          {children}
        </span>
      </Link>
      {action}
    </li>
  );
}

/** A poured drink in My Bar. */
export function PouredRow({ href, name, mood, onClick, children, action, below }: {
  href: string; name: string; mood: Mood | null; onClick?: () => void; children?: React.ReactNode; action: React.ReactNode; below?: React.ReactNode;
}) {
  return (
    <li className="border-b border-rule py-1.5">
      <div className="flex items-center gap-2">
        <Link href={href} onClick={onClick} className="flex min-w-0 flex-1 items-center gap-4 py-2">
          <span aria-hidden data-mood={mood ?? DEFAULT_MOOD} className="h-9 w-1.5 shrink-0 bg-field" />
          <span className="min-w-0">
            <span className="display block text-[19px] leading-snug">{name}</span>
            {children}
          </span>
        </Link>
        {action}
      </div>
      {below}
    </li>
  );
}

/** A poured drink on the home page. */
export function RecentRow({ href, name, mood }: { href: string; name: string; mood: Mood | null }) {
  return (
    <li className="border-b border-rule">
      <Link href={href} className="group flex min-h-16 items-center gap-4 py-2">
        <span aria-hidden data-mood={mood ?? DEFAULT_MOOD} className="h-9 w-1.5 shrink-0 bg-field transition-[width] duration-(--dur-feedback) group-hover:w-4" />
        <span className="display min-w-0 text-[21px] leading-snug">{name}</span>
      </Link>
    </li>
  );
}

/** An answer in the search. A drink takes two lines beside its glass; a way to filter the menu takes one. */
export function SearchOption({ id, name, line, drink, active, onPointerMove, onClick }: {
  id: string; name: string; line: string; drink?: { imageUrl: string | null; mood: Mood | null }; active: boolean; onPointerMove?: () => void; onClick?: () => void;
}) {
  return (
    <li
      id={id}
      role="option"
      aria-selected={active}
      onPointerMove={onPointerMove}
      onClick={onClick}
      className={cn("flex min-h-12 cursor-pointer items-center gap-4 rounded-md px-3 py-1.5", active && "bg-ink/10")}
    >
      {drink && <SmallGlass src={drink.imageUrl} mood={drink.mood} />}
      <span className={drink ? "min-w-0" : "flex min-w-0 flex-1 items-baseline justify-between gap-4"}>
        <span className="display block text-[19px] leading-snug">{name}</span>
        <span className="block truncate text-[15px] text-note">{line}</span>
      </span>
    </li>
  );
}
