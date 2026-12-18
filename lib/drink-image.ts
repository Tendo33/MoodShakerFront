import "server-only";

import { buildImagePrompt } from "@/lib/ai/prompts";
import { generateImage } from "@/lib/ai/provider";
import { setDrinkImage, toView, type DrinkView } from "@/lib/db/drinks";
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

export function inflightDrinkImage(id: string): Promise<DrinkView | null> | undefined {
  return inflight.get(id);
}

/**
 * Photographs a drink from its stored recipe and stores the picture. Resolves
 * to null when the row disappeared meanwhile. Any failure leaves the row
 * untouched and rejects.
 */
export function photographDrink(row: DrinkRow, requestId?: string): Promise<DrinkView | null> {
  const existing = inflight.get(row.id);
  if (existing) return existing;

  const task = (async (): Promise<DrinkView | null> => {
    // Fail before paying for a picture there is nowhere to keep.
    assertStorageConfigured();
    const sourceUrl = await generateImage(buildImagePrompt(row.recipe));
    const stored = await storeImage(row.id, sourceUrl);
    const updated = await setDrinkImage(row.id, stored.imageUrl, stored.thumbnailUrl);
    if (!updated) return null;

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
