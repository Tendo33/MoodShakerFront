import { sql } from "drizzle-orm";
import { index, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type { Order } from "@/lib/domain/order";
import type { Recipe } from "@/lib/domain/recipe";

/**
 * One row per poured drink. A drink starts private (reachable only with its
 * edit token) and becomes public when `publishedAt` is set; withdrawing clears
 * it again. Seeded classics have no token and are published from the start.
 */
export const drinks = pgTable(
  "drinks",
  {
    id: text("id").primaryKey(),
    /** SHA-256 of the edit token. The token itself is never stored. */
    editTokenHash: text("edit_token_hash"),
    order: jsonb("order").$type<Order>(),
    recipe: jsonb("recipe").$type<Recipe>().notNull(),
    /** Copied out of `recipe` so the gallery can filter on an index. */
    baseSpirit: text("base_spirit").notNull(),
    /** Copied out of `order` so the gallery can filter on an index. */
    mood: text("mood").notNull(),
    /** Copied out of `recipe` so the gallery can filter on an index. */
    alcoholLevel: text("alcohol_level").notNull(),
    /** Copied out of `recipe`; a GIN index serves the `@>` containment filter. */
    flavorProfiles: jsonb("flavor_profiles").$type<Recipe["flavorProfiles"]>().notNull(),
    imageUrl: text("image_url"),
    thumbnailUrl: text("thumbnail_url"),
    /** Assigned on first publish and kept afterwards, so a re-publish keeps its URL. */
    slug: text("slug").unique(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Matches the gallery's keyset pagination over published rows.
    index("drinks_published_idx")
      .on(table.publishedAt.desc(), table.id.desc())
      .where(sql`${table.publishedAt} is not null`),
    index("drinks_base_spirit_idx").on(table.baseSpirit),
    index("drinks_mood_idx").on(table.mood),
    index("drinks_alcohol_level_idx").on(table.alcoholLevel),
    index("drinks_flavor_profiles_idx").using("gin", table.flavorProfiles),
  ],
);

/**
 * A pour that has been accepted but has no recipe yet. The id and the token
 * hash are the ones the finished drink will carry, so the browser keeps the
 * key from the first moment and can come back after a dropped connection.
 * The row is deleted when the drink is stored; a failed pour stays `failed`
 * until it is swept.
 */
export const pours = pgTable(
  "pours",
  {
    id: text("id").primaryKey(),
    editTokenHash: text("edit_token_hash").notNull(),
    order: jsonb("order").$type<Order>().notNull(),
    /** `pending` while the bartender works; `failed` once it gave up. */
    status: text("status").$type<"pending" | "failed">().notNull().default("pending"),
    /** The API error code a failed pour reports, e.g. `RECIPE_INVALID`. */
    errorCode: text("error_code"),
    /**
     * Set the first time the browser reads the pour back, which proves the
     * `accepted` frame (and so the key) reached it. A pour that loses its
     * connection while still unclaimed has no owner and is cancelled.
     */
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    /** Bumped by the running job. A pending pour whose job stopped beating died with its process. */
    heartbeatAt: timestamp("heartbeat_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("pours_created_at_idx").on(table.createdAt)],
);

/**
 * The photograph a drink is waiting for, one at most. It is written before the
 * picture is asked for, so a restart half-way does not lose it: another
 * process takes over once the heartbeat stops. Deleted when the picture is in.
 */
export const photos = pgTable("photos", {
  drinkId: text("drink_id")
    .primaryKey()
    .references(() => drinks.id, { onDelete: "cascade" }),
  status: text("status").$type<"running" | "failed">().notNull().default("running"),
  /** Who is working on it. A new one is written on every takeover, so a process that was given up on cannot store its late picture. */
  lease: text("lease").notNull(),
  /** How often it was started. Each start may cost a picture. */
  starts: integer("starts").notNull().default(1),
  heartbeatAt: timestamp("heartbeat_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("rate_limits_reset_at_idx").on(table.resetAt)],
);

export type DrinkRow = typeof drinks.$inferSelect;
export type PourRow = typeof pours.$inferSelect;
