/** The empty bar, before the glasses are on it. */
export default function GalleryLoading() {
  return (
    <div className="px-(--pad) pt-24 pb-20 max-[760px]:pt-18" aria-busy="true">
      <div className="h-[clamp(53px,7.2vw,106px)]" />
      <div className="mt-[180px] h-px bg-rule max-[760px]:mt-[196px]" />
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
