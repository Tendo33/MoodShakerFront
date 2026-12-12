export default function GalleryLoading() {
  return (
    <div className="frame py-10 sm:py-14" aria-busy="true">
      <div className="border-b border-ink/[0.08] pb-8">
        <div className="h-3.5 w-24 rounded-full bg-surface motion-safe:animate-pulse" />
        <div className="mt-4 h-10 w-64 max-w-full rounded-md bg-surface motion-safe:animate-pulse" />
        <div className="mt-3 h-4 w-96 max-w-full rounded-md bg-surface/80 motion-safe:animate-pulse" />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-ink/[0.08] pb-5">
        {Array.from({ length: 7 }).map((_, i) => (
          <div
            key={i}
            className="h-9 w-20 rounded-full bg-surface motion-safe:animate-pulse"
          />
        ))}
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border border-ink/[0.075] bg-white p-3"
          >
            <div className="aspect-[4/5] w-full rounded-xl bg-surface motion-safe:animate-pulse" />
            <div className="mt-4 space-y-2.5 px-1 pb-2">
              <div className="h-5 w-2/3 rounded bg-surface motion-safe:animate-pulse" />
              <div className="h-3.5 w-1/2 rounded bg-surface/80 motion-safe:animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
