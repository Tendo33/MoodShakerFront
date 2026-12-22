/**
 * Adds the missing cut-out beside every generated photograph already in the
 * bucket. Photographs taken since cut-outs were introduced have theirs; the
 * site falls back to the original for the rest until this has run.
 *
 *   pnpm cutouts:backfill            # list what is missing, write nothing
 *   pnpm cutouts:backfill --write    # cut and upload them
 *
 * Needs DATABASE_URL (read only) and R2_*. Originals are never changed, and a
 * photograph that already has its cut-out is skipped, so it is safe to repeat.
 */
import { isNotNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { cutoutUrl } from "../lib/cutout";
import { drinks } from "../lib/db/schema";
import { cutForField } from "../lib/image-levels";
import { storeCutout } from "../lib/storage";

const write = process.argv.includes("--write");

async function main() {
  const client = postgres(process.env.DATABASE_URL ?? "", { max: 1, prepare: false });
  const rows = await drizzle(client)
    .select({ id: drinks.id, imageUrl: drinks.imageUrl })
    .from(drinks)
    .where(isNotNull(drinks.imageUrl));
  await client.end();

  let missing = 0;
  let failed = 0;
  for (const { id, imageUrl } of rows) {
    // Seeds are files in public/, cut by `pnpm seeds:build cutouts`.
    if (!imageUrl?.startsWith("https://")) continue;
    if ((await fetch(cutoutUrl(imageUrl), { method: "HEAD" })).ok) continue;
    missing += 1;
    if (!write) {
      console.log(`missing  ${id}`);
      continue;
    }
    try {
      const photograph = await fetch(imageUrl);
      if (!photograph.ok) throw new Error(`photograph answered ${photograph.status}`);
      await storeCutout(imageUrl, await cutForField(Buffer.from(await photograph.arrayBuffer())));
      console.log(`cut      ${id}`);
    } catch (error) {
      failed += 1;
      console.error(`failed   ${id}: ${error instanceof Error ? error.message : error}`);
    }
  }
  console.log(`${missing} missing${write ? `, ${missing - failed} written, ${failed} failed` : ". Run with --write to add them."}`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
