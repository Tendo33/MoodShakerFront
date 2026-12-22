import { Glass } from "@/components/Glass";
import type { Mood } from "@/lib/domain/vocabulary";
import { DEFAULT_MOOD } from "@/lib/moods";

/** A drink in a list: its glass on a square of its mood's colour. */
export function SmallGlass({ src, mood }: { src: string | null; mood: Mood | null }) {
  return (
    <span data-mood={mood ?? DEFAULT_MOOD} className="block size-14 shrink-0 rounded-sm bg-field p-1.5">
      {src && <Glass src={src} alt="" sizes="56px" />}
    </span>
  );
}
