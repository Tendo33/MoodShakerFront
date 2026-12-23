import Link from "next/link";
import { SmallGlass } from "@/components/SmallGlass";
import type { Mood } from "@/lib/domain/vocabulary";
import { DEFAULT_MOOD } from "@/lib/moods";
import { cn } from "@/lib/utils";

interface Drink {
  name: string;
  mood: Mood | null;
  /** Its glass, or an empty square while there is no picture; left out, a stripe of the mood stands there. */
  image?: string | null;
}

function Mark({ mood, image }: Pick<Drink, "mood" | "image">) {
  return image === undefined ? (
    <span aria-hidden data-mood={mood ?? DEFAULT_MOOD} className="h-9 w-1.5 shrink-0 bg-field" />
  ) : (
    <SmallGlass src={image} mood={mood} />
  );
}

/** A drink in a list: in My Bar, and among the poured ones at home. */
export function DrinkRow({ href, name, mood, image, onClick, children, action, below, gone }: Drink & {
  href: string;
  onClick?: () => void;
  /** Under the name. */
  children?: React.ReactNode;
  action?: React.ReactNode;
  below?: React.ReactNode;
  /** Taken away, and still here to be put back. */
  gone?: boolean;
}) {
  return (
    <li className="border-b border-rule py-1.5">
      <div className="-mx-3 flex items-center gap-1">
        <Link href={href} onClick={onClick} className={cn("row flex-1 transition-opacity", gone && "opacity-60")}>
          <Mark mood={mood} image={image} />
          <span className="min-w-0">
            <span className={cn("display block text-name leading-7", gone && "line-through decoration-1")}>{name}</span>
            {children}
          </span>
        </Link>
        {action}
      </div>
      {below}
    </li>
  );
}

/** An answer in the search: a drink with its glass, or a way to filter the menu, on one line. */
export function SearchOption({ id, name, line, drink, active, onPointerMove, onClick }: {
  id: string; name: string; line: string; drink?: { imageUrl: string | null; mood: Mood | null }; active: boolean; onPointerMove?: () => void; onClick?: () => void;
}) {
  return (
    <li id={id} role="option" aria-selected={active} onPointerMove={onPointerMove} onClick={onClick} className="row cursor-pointer">
      {drink && <Mark mood={drink.mood} image={drink.imageUrl} />}
      <span className={cn("min-w-0", !drink && "flex flex-1 items-baseline justify-between gap-4")}>
        <span className="display block text-name leading-7">{name}</span>
        <span className="block truncate text-sm text-note">{line}</span>
      </span>
    </li>
  );
}
