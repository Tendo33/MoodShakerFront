import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildBackup, MAX_SAVED, mergeSaved, readBackup, readFullBackup, type SavedDrink } from "@/lib/backup";

const now = new Date("2026-11-30T12:00:00Z");
const at = (day: number) => new Date(Date.UTC(2026, 0, 1 + day)).toISOString();

const drink = (id: string, day: number, extra: Partial<SavedDrink> = {}): SavedDrink => ({
  id,
  editToken: `token-${id}`,
  name: { cn: `酒${id}`, en: `Drink ${id}` },
  createdAt: at(day),
  mood: "blue",
  ...extra,
});

describe("backup file", () => {
  it("round-trips the saved drinks", () => {
    const drinks = [drink("a", 3), drink("b", 2, { mood: null })];
    assert.deepEqual(readBackup(buildBackup(drinks, now), now), drinks);
  });

  it("refuses anything that is not a MoodShaker backup", () => {
    assert.equal(readBackup("not json", now), null);
    assert.equal(readBackup("[]", now), null);
    assert.equal(readBackup("null", now), null);
    assert.equal(readBackup("5", now), null);
    assert.equal(readBackup(JSON.stringify({ kind: "other", drinks: [] }), now), null);
    assert.equal(readBackup(JSON.stringify({ kind: "moodshaker-backup", drinks: "x" }), now), null);
    assert.deepEqual(readBackup(JSON.stringify({ kind: "moodshaker-backup", drinks: [] }), now), []);
  });

  it("drops unusable entries, repeats and overlong keys, and repairs the rest", () => {
    const text = JSON.stringify({
      kind: "moodshaker-backup",
      drinks: [
        null,
        "x",
        { id: "", editToken: "t" },
        { id: "no-token" },
        { id: "long-token", editToken: "t".repeat(257) },
        { id: "long-id".padEnd(65, "x"), editToken: "t" },
        { id: "dup", editToken: "first" },
        { id: "dup", editToken: "second" },
        { id: "bare", editToken: "t", name: "just a string", createdAt: "yesterday", mood: "angry" },
      ],
    });

    const drinks = readBackup(text, now)!;
    assert.deepEqual(
      drinks.map((item) => item.id),
      ["dup", "bare"],
    );
    assert.equal(drinks[0].editToken, "first");
    assert.deepEqual(drinks[1], {
      id: "bare",
      editToken: "t",
      name: { cn: "bare", en: "bare" },
      createdAt: now.toISOString(),
      mood: null,
    });
  });

  it("reads no more than a browser could hold", () => {
    const many = Array.from({ length: 500 }, (_, index) => drink(`d${index}`, index));
    assert.equal(readBackup(buildBackup(many, now), now)!.length, 200);
  });

  it("round-trips v2 full-bar backups (favorites, pantry, tasting log) while staying v1-compatible", () => {
    const drinks = [drink("a", 3)];
    const bar = {
      favorites: [
        {
          slug: "boulevardier",
          name: "Boulevardier",
          altName: "花花公子",
          mood: "reflect" as const,
          baseSpirit: "whiskey" as const,
          alcoholLevel: "high" as const,
          imageUrl: "/drinks/boulevardier.webp",
          savedAt: now.toISOString(),
        },
      ],
      pantry: ["whiskey" as const, "gin" as const],
      tastingLog: {
        boulevardier: { madeCount: 2, rating: 5, note: "Orange peel twist!" },
      },
    };
    const serialized = buildBackup(drinks, now, bar);
    assert.equal(JSON.parse(serialized).version, 2);
    // v1 reader still returns drinks array cleanly.
    assert.deepEqual(readBackup(serialized, now), drinks);
    // Full reader restores bar section cleanly.
    const full = readFullBackup(serialized, now);
    assert.deepEqual(full?.drinks, drinks);
    assert.deepEqual(full?.bar, bar);
  });
});

describe("mergeSaved", () => {
  it("keeps the token already here when the same drink comes in again", () => {
    const result = mergeSaved([drink("a", 1, { editToken: "mine" })], [drink("a", 1, { editToken: "theirs" })]);
    assert.equal(result.added, 0);
    assert.equal(result.merged.length, 1);
    assert.equal(result.merged[0].editToken, "mine");
  });

  it("puts the newest first", () => {
    const result = mergeSaved([drink("old", 1), drink("new", 5)], [drink("mid", 3)]);
    assert.deepEqual(
      result.merged.map((item) => item.id),
      ["new", "mid", "old"],
    );
    assert.equal(result.added, 1);
  });

  it("stops at the cap and counts only what got in", () => {
    const existing = Array.from({ length: MAX_SAVED - 5 }, (_, index) => drink(`e${index}`, index + 10));
    const newer = Array.from({ length: 10 }, (_, index) => drink(`n${index}`, index + 100));
    const older = Array.from({ length: 3 }, (_, index) => drink(`o${index}`, index));

    const grown = mergeSaved(existing, newer);
    assert.equal(grown.merged.length, MAX_SAVED);
    assert.equal(grown.added, 10);

    const full = mergeSaved(grown.merged, older);
    assert.equal(full.merged.length, MAX_SAVED);
    assert.equal(full.added, 0, "older drinks fall off the end of a full list");
  });
});
