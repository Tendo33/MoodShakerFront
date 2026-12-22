import Link from "next/link";
import { Glass } from "@/components/Glass";
import type { Mood } from "@/lib/domain/vocabulary";
import { glassShape } from "@/lib/glass";
import { DEFAULT_MOOD } from "@/lib/moods";

/**
 * One glass standing on the bar: true to its height beside the others, with its
 * mood's colour rising behind it when pointed at. Goes in a `.shelf` list.
 */
export function ShelfGlass({
  href,
  name,
  line,
  glass,
  imageUrl,
  mood,
  corner,
  priority,
  onClick,
}: {
  href: string;
  name: string;
  line?: string;
  glass?: string | null;
  imageUrl: string | null;
  mood: Mood | null;
  /** Something of its own in the corner, such as the favourite heart. */
  corner?: React.ReactNode;
  priority?: boolean;
  onClick?: () => void;
}) {
  return (
    <li className="relative">
      <Link href={href} onClick={onClick} className="block pt-8">
        <span className="shelf-stand" data-mood={mood ?? DEFAULT_MOOD}>
          {imageUrl && (
            <span className="shelf-glass" style={{ height: `${glassShape(glass).stands}%` }}>
              <Glass src={imageUrl} alt="" sizes="(min-width: 761px) 220px, 46vw" priority={priority} />
            </span>
          )}
        </span>
        <span className="block pe-2 pt-3 pb-9 text-[15px] leading-[23px]">
          <span className="display block text-[21px] leading-7 lang-en:text-[19px] lang-en:leading-6.5">{name}</span>
          {line}
        </span>
      </Link>
      {corner && <div className="absolute end-1 top-1">{corner}</div>}
    </li>
  );
}
