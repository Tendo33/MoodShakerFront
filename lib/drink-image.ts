import "server-only";

import { buildImagePrompt } from "@/lib/ai/prompts";
import { generateImage } from "@/lib/ai/provider";
import { setDrinkImage, toView, type DrinkView } from "@/lib/db/drinks";
import { consumeRateLimit } from "@/lib/db/rate-limit";
import type { DrinkRow } from "@/lib/db/schema";
import { logger } from "@/lib/log";
import { assertStorageConfigured, deleteImages, storeImage } from "@/lib/storage";

/**
 * Process-local singleflight per drink id. The pour job starts the first
 * photograph itself; a browser asking for it meanwhile joins the same task
 * instead of paying for a second picture or racing to overwrite the URL.
 */
const g = globalThis as unknown as {
  __moodshakerInflightImages?: Map<string, Promise<DrinkView | null>>;
};
const inflight = (g.__moodshakerInflightImages ??= new Map());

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

/**
 * Photographs a drink from its stored recipe and stores the picture. Resolves
 * to null when the row disappeared meanwhile. Any failure leaves the row
 * untouched and rejects; a denied charge rejects with ImageBudgetError.
 */
export function photographDrink(row: DrinkRow, { requestId, charge }: PhotographOptions = {}): Promise<DrinkView | null> {
  const existing = inflight.get(row.id);
  if (existing) return existing;

  const task = (async (): Promise<DrinkView | null> => {
    // Fail before paying for a picture there is nowhere to keep.
    assertStorageConfigured();
    if (charge && !(await charge())) throw new ImageBudgetError();
    const sourceUrl = await generateImage(buildImagePrompt(row.recipe));
    const stored = await storeImage(row.id, sourceUrl);
    const updated = await setDrinkImage(row.id, stored.imageUrl, stored.thumbnailUrl);
    if (!updated) {
      // The drink was deleted while it was being photographed; nothing will ever point at these files.
      void deleteImages([stored.imageUrl, stored.thumbnailUrl]);
      return null;
    }

    // Only after the new URLs are committed, and never the URL that was just written.
    const replaced = [row.imageUrl, row.thumbnailUrl].filter(
      (url): url is string => Boolean(url) && url !== stored.imageUrl && url !== stored.thumbnailUrl,
    );
    if (replaced.length > 0) void deleteImages(replaced);

    logger("image", requestId ? { requestId } : undefined).info("Image stored", { drinkId: row.id });
    return toView(updated);
  })().finally(() => {
    if (inflight.get(row.id) === task) inflight.delete(row.id);
  });

  inflight.set(row.id, task);
  return task;
}
