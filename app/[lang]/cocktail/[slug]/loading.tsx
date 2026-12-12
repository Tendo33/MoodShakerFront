export default function CocktailDetailLoading() {
  return (
    <div className="sheet py-10 sm:py-14" aria-busy="true">
      <div className="h-4 w-28 rounded bg-surface motion-safe:animate-pulse" />

      <div className="mt-8 grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-5">
          <div className="aspect-[4/5] w-full rounded-2xl border border-ink/[0.08] bg-surface motion-safe:animate-pulse" />
        </div>
        <div className="space-y-5 lg:col-span-7">
          <div className="h-3.5 w-32 rounded-full bg-surface motion-safe:animate-pulse" />
          <div className="h-12 w-3/4 rounded-md bg-surface motion-safe:animate-pulse" />
          <div className="h-5 w-full rounded bg-surface/80 motion-safe:animate-pulse" />
          <div className="h-5 w-5/6 rounded bg-surface/80 motion-safe:animate-pulse" />
          <div className="mt-6 grid grid-cols-3 gap-4 border-y border-ink/[0.08] py-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <div className="h-3 w-14 rounded bg-surface motion-safe:animate-pulse" />
                <div className="h-5 w-20 rounded bg-surface motion-safe:animate-pulse" />
              </div>
            ))}
          </div>
          <div className="flex gap-3 pt-2">
            <div className="h-11 w-32 rounded-full bg-surface motion-safe:animate-pulse" />
            <div className="h-11 w-32 rounded-full bg-surface/80 motion-safe:animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
