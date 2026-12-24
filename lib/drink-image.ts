import "server-only";

import { buildImagePrompt } from "@/lib/ai/prompts";
import { generateImage } from "@/lib/ai/provider";
import { toView, type DrinkView } from "@/lib/db/drinks";
import {
  beatPhoto,
  failPhoto,
  finishPhoto,
  openPhoto,
  PHOTO_HEARTBEAT_MS,
  takeOverPhotos,
} from "@/lib/db/photos";
import { consumeRateLimit } from "@/lib/db/rate-limit";
import type { DrinkRow } from "@/lib/db/schema";
import { logger } from "@/lib/log";
import { Slots } from "@/lib/slots";
import { assertStorageConfigured, deleteImages, download, prepareImage, uploadImage, type PreparedImage } from "@/lib/storage";

/** Pictures worked on at once. The others wait at the provider's end of the connection. */
const PICTURES_AT_ONCE = 3;
/** Pictures fetched from an address and held until worked on. Mostly waiting, so a slow host may not hold up the work. */
const DOWNLOADS_AT_ONCE = 16;

/**
 * Process-local singleflight per drink id. The pour job starts the first
 * photograph itself; a browser asking for it meanwhile joins the same task.
 * Between processes the `photos` table does the same.
 */
const g = globalThis as unknown as {
  __moodshakerInflightImages?: Map<string, Promise<DrinkView | null>>;
  __moodshakerPictures?: Slots;
  __moodshakerDownloads?: Slots;
};
const inflight = (g.__moodshakerInflightImages ??= new Map());
const pictures = (g.__moodshakerPictures ??= new Slots(PICTURES_AT_ONCE));
const downloads = (g.__moodshakerDownloads ??= new Slots(DOWNLOADS_AT_ONCE));

/**
 * Per-IP picture budget. Every picture a visitor causes is charged here: the
 * pour job's first photograph as well as retakes through the image route.
 */
export function consumeImageIpBudget(ip: string) {
  return consumeRateLimit(`image-ip:${ip}`, 12, 60 * 60_000);
}

/** The picture budget was spent; nothing was generated. */
export class ImageBudgetError extends Error {
  constructor() {
    super("Picture budget spent");
    this.name = "ImageBudgetError";
  }
}

export interface PhotographOptions {
  requestId?: string;
  /**
   * Charges the caller's picture budget, answering whether it may go ahead. It runs inside the shared
   * task, so a caller who ends up joining a photograph already in progress is never charged for it.
   */
  charge?: () => Promise<boolean>;
}

export function inflightDrinkImage(id: string): Promise<DrinkView | null> | undefined {
  return inflight.get(id);
}

/** The drink as it is, with word that its photograph is still being made. */
export function pendingView(row: DrinkRow): DrinkView {
  return { ...toView(row), photoPending: true };
}

function share(id: string, work: () => Promise<DrinkView | null>): Promise<DrinkView | null> {
  const existing = inflight.get(id);
  if (existing) return existing;
  const task = work().finally(() => {
    if (inflight.get(id) === task) inflight.delete(id);
  });
  inflight.set(id, task);
  return task;
}

/** The picture is paid for and uploaded: a database that is away for a moment is waited for, for less long than the lease lasts. */
async function keep<T>(write: () => Promise<T>): Promise<T> {
  for (let wait = 500; ; wait *= 2) {
    try {
      return await write();
    } catch (error) {
      if (wait > 16_000) throw error;
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}

/** Asks for the picture and gets it ready to be stored. */
async function makePicture(prompt: string): Promise<PreparedImage> {
  const made = await generateImage(prompt, (read) =>
    pictures.run(async () => {
      const source = await read();
      // Only a picture that came inside the answer is here already.
      return source.startsWith("data:") ? prepareImage(await download(source)) : { source };
    }),
  );
  if (!("source" in made)) return made;
  return downloads.run(async () => {
    const downloaded = await download(made.source);
    return pictures.run(() => prepareImage(downloaded));
  });
}

/** Makes and stores the picture of a photograph this process holds the lease of. */
async function develop(row: DrinkRow, lease: string, requestId?: string): Promise<DrinkView | null> {
  const log = logger("image", { requestId, drinkId: row.id });
  const heartbeat = setInterval(() => {
    beatPhoto(row.id, lease).catch((error: unknown) => log.warn("Photo heartbeat failed", { error }));
  }, PHOTO_HEARTBEAT_MS);
  try {
    const prepared = await makePicture(buildImagePrompt(row.recipe));
    const stored = await uploadImage(row.id, prepared);
    const finished = await keep(() => finishPhoto(row.id, lease, stored));
    if (!finished) {
      // Deleted, or taken over, while it was being photographed: nothing will ever point at these files.
      void deleteImages([stored.imageUrl, stored.thumbnailUrl]);
      return null;
    }
    // Only after the new URLs are committed.
    if (finished.replaced.length > 0) void deleteImages(finished.replaced);
    log.info("Image stored");
    return toView(finished.row);
  } catch (error) {
    await failPhoto(row.id, lease).catch((failError: unknown) => log.error("Could not mark photo failed", { error: failError }));
    throw error;
  } finally {
    clearInterval(heartbeat);
  }
}

/**
 * Photographs a drink from its stored recipe and stores the picture. Resolves
 * to null when the row disappeared meanwhile, and to a pending view while
 * another process is on it. Any failure leaves the row untouched and rejects;
 * a denied charge rejects with ImageBudgetError.
 */
export function photographDrink(row: DrinkRow, { requestId, charge }: PhotographOptions = {}): Promise<DrinkView | null> {
  return share(row.id, async () => {
    // Fail before paying for a picture there is nowhere to keep.
    assertStorageConfigured();
    if (charge && !(await charge())) throw new ImageBudgetError();
    const lease = await openPhoto(row.id);
    if (!lease) return pendingView(row);
    return develop(row, lease, requestId);
  });
}

/** Goes on with photographs whose process died, one drink's or all. They were charged for when they were first asked for. */
export async function resumePhotographs(drinkId?: string): Promise<void> {
  assertStorageConfigured();
  for (const { row, lease } of await takeOverPhotos(drinkId)) {
    logger("image").info("Photograph taken over", { drinkId: row.id });
    share(row.id, () => develop(row, lease)).catch((error: unknown) => {
      logger("image").warn("Resumed photograph failed", { drinkId: row.id, error });
    });
  }
}
