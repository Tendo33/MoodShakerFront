import { MOODS } from "@/lib/domain/vocabulary";

/** The empty bar, before the glasses are on it. Built from what will stand there, so nothing moves when it arrives. */
export default function GalleryLoading() {
  return (
    <div className="px-(--pad) pt-24 pb-20 max-[760px]:pt-18" aria-busy="true">
      <div aria-hidden>
        {/* A heading's line, without its words: this file cannot know the language. */}
        <div className="display h-[1.2em] text-page" />
        <div className="doors mt-5 max-[760px]:mt-3">
          <a className="paper" />
          {MOODS.map((mood) => <a key={mood} data-mood={mood} />)}
        </div>
        <div className="mt-3 h-11" />
        <div className="mt-6 h-17.5 border-y border-rule max-[760px]:h-45" />
        <ul className="shelf mt-17">
          {Array.from({ length: 6 }, (_, index) => (
            <li key={index} className="pt-8 pb-24">
              <span className="shelf-stand" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
