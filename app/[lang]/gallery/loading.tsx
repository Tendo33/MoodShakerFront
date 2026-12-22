/** The empty bar, before the glasses are on it. */
export default function GalleryLoading() {
  return (
    <div className="px-(--pad) pt-28 pb-20 max-[760px]:pt-20" aria-busy="true">
      <div className="h-[clamp(53px,7.2vw,106px)]" />
      <div className="mt-40 h-px bg-rule" />
      <ul className="shelf mt-16" aria-hidden>
        {Array.from({ length: 6 }, (_, index) => (
          <li key={index} className="pt-8 pb-24">
            <span className="shelf-stand" />
          </li>
        ))}
      </ul>
    </div>
  );
}
