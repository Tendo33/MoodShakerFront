/**
 * Picks up the photographs the last process left behind: at the start, and once
 * more when the heartbeat of a process that stopped a moment ago has run out.
 * Not on a timer, so an idle site leaves its database asleep; one lost later is
 * found by the page that waits for it.
 *
 * Production only: a development server may share a database with one that is
 * still working.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { hasUnfinishedPhotos, PHOTO_STALE_MS } = await import("@/lib/db/photos");
  const { logger } = await import("@/lib/log");

  const resume = async () => {
    try {
      if (!(await hasUnfinishedPhotos())) return;
      // Loaded only when there is something to do: the image code takes some 20 MB.
      const { resumePhotographs } = await import("@/lib/drink-image");
      await resumePhotographs();
    } catch (error) {
      logger("image").warn("Could not resume photographs", { error });
    }
  };
  void resume();
  setTimeout(resume, PHOTO_STALE_MS + 15_000).unref();
}
