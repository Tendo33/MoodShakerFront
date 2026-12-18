import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { sampleRecipe } from "../fixtures/recipe";

test("redirects to a locale and carries the mood into the questionnaire", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/(cn|en)$/);

  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1, name: /Tell us the mood/ })).toBeVisible();
  await page.getByRole("button", { name: "Quiet night" }).click();
  await page.getByRole("link", { name: /Shake one for Quiet night/ }).click();

  await expect(page).toHaveURL(/\/en\/questions\?mood=reflect/);
  await expect(page.getByRole("heading", { name: "How strong?" })).toBeVisible();
  await page.getByRole("button", { name: /Back/ }).click();
  await expect(page.getByRole("radio", { name: /Quiet night/ })).toBeChecked();
});

test("menu lists the seeded drinks and opens a detail page", async ({ page }) => {
  await page.goto("/en/gallery");
  await expect(page.getByRole("heading", { level: 1, name: "The Menu" })).toBeVisible();
  await page.getByRole("link", { name: /Boulevardier/ }).first().click();
  await expect(page).toHaveURL(/\/en\/cocktail\/boulevardier$/);
  await expect(page.getByRole("heading", { level: 1, name: "Boulevardier" })).toBeVisible();
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
});

test("a private drink without its token explains itself", async ({ page }) => {
  await page.goto("/en/drink/doesnotexist");
  await expect(page.getByRole("heading", { name: "We can't find this drink" })).toBeVisible();
});

test("a refresh part-way through the questionnaire keeps the answers", async ({ page }) => {
  await page.goto("/en/questions?mood=reflect");
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
  await page.getByText("Strong", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your home bar" })).toBeVisible();
  await expect(page.getByText("Pick your skill to continue.")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Your home bar" })).toBeVisible();
  await page.getByRole("button", { name: /Back/ }).click();
  await expect(page.getByRole("radio", { name: /Strong/ })).toBeChecked();
});

test("a private drink goes on the menu once photographed, and comes off again", async ({ page }) => {
  test.skip(!process.env.DATABASE_URL, "needs DATABASE_URL to plant a private drink");
  const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  const id = `e2e${Date.now().toString(36)}`;
  const editToken = `token-${id}`;
  const hash = createHash("sha256").update(editToken).digest("hex");

  try {
    // A private copy of a seed, without its photograph.
    await sql`
      insert into drinks (id, edit_token_hash, "order", recipe, base_spirit, mood, alcohol_level, flavor_profiles)
      select ${id}, ${hash}, "order", recipe, base_spirit, mood, alcohol_level, flavor_profiles
      from drinks where id = 'seed-boulevardier'`;
    await sql`delete from rate_limits where key like 'publish:%'`;

    await page.addInitScript(
      (saved) => localStorage.setItem("moodshaker:drinks", JSON.stringify([saved])),
      { id, editToken, name: { cn: "花花公子", en: "Boulevardier" }, createdAt: new Date().toISOString() },
    );
    // The page asks for a photograph by itself; never let that reach the image model.
    await page.route(`**/api/drinks/${id}/image`, (route) =>
      route.fulfill({ status: 502, json: { ok: false, error: { code: "IMAGE_FAILED" } } }),
    );

    await page.goto(`/en/drink/${id}`);
    await expect(page.getByRole("heading", { level: 1, name: "Boulevardier" })).toBeVisible();
    await expect(page.getByText("The photo didn't come out.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Add to the public menu" })).toBeDisabled();
    await expect(page.getByText("A drink goes on the menu once it has its photograph.")).toBeVisible();

    await sql`
      update drinks set image_url = seed.image_url, thumbnail_url = seed.thumbnail_url
      from drinks seed where seed.id = 'seed-boulevardier' and drinks.id = ${id}`;
    await page.reload();
    await page.getByRole("button", { name: "Add to the public menu" }).click();
    await expect(page.getByText("On the public menu.")).toBeVisible();

    // The seed already owns /cocktail/boulevardier, so this copy gets a suffixed address.
    const publicPath = await page.getByRole("link", { name: "View public page" }).getAttribute("href");
    expect(publicPath).toMatch(/\/en\/cocktail\/boulevardier-.+/);
    expect((await page.request.get(publicPath!)).status()).toBe(200);

    await page.getByRole("button", { name: "Take it off the menu" }).click();
    const withdraw = page.getByRole("dialog");
    await expect(withdraw.getByText("The public link stops working.")).toBeVisible();
    await withdraw.getByRole("button", { name: "Keep it listed" }).click();
    await expect(page.getByText("On the public menu.")).toBeVisible();

    await page.getByRole("button", { name: "Take it off the menu" }).click();
    await page.getByRole("button", { name: "Take it off", exact: true }).click();
    await expect(page.getByRole("button", { name: "Add to the public menu" })).toBeEnabled();
    expect((await page.request.get(publicPath!)).status()).toBe(404);
  } finally {
    await sql`delete from drinks where id = ${id}`;
    await sql.end();
  }
});

test("a backup file opens a private drink in a browser that never held it", async ({ page }) => {
  test.skip(!process.env.DATABASE_URL, "needs DATABASE_URL to plant a private drink");
  const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  const id = `e2eb${Date.now().toString(36)}`;
  const editToken = `token-${id}`;
  const hash = createHash("sha256").update(editToken).digest("hex");
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));

  try {
    // A private copy of a seed, photograph included, so the page has nothing to ask the image model for.
    await sql`
      insert into drinks (id, edit_token_hash, "order", recipe, base_spirit, mood, alcohol_level, flavor_profiles, image_url, thumbnail_url)
      select ${id}, ${hash}, "order", recipe, base_spirit, mood, alcohol_level, flavor_profiles, image_url, thumbnail_url
      from drinks where id = 'seed-boulevardier'`;
    await page.route(`**/api/drinks/${id}/image`, (route) =>
      route.fulfill({ status: 502, json: { ok: false, error: { code: "IMAGE_FAILED" } } }),
    );

    // No saved drinks in this browser: the page cannot open it, and offers the import.
    await page.goto(`/en/drink/${id}`);
    await expect(page.getByRole("heading", { name: "We can't find this drink" })).toBeVisible();
    const file = page.locator('input[type="file"]');

    await file.setInputFiles({ name: "nope.json", mimeType: "application/json", buffer: Buffer.from("not a backup") });
    await expect(page.getByText("That isn't a MoodShaker backup file.")).toBeVisible();

    const backup = {
      kind: "moodshaker-backup",
      version: 1,
      drinks: [{ id, editToken, name: { cn: "花花公子", en: "Boulevardier" }, createdAt: new Date().toISOString() }],
    };
    await file.setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(backup)),
    });
    await expect(page.getByRole("heading", { level: 1, name: "Boulevardier" })).toBeVisible();

    // The key is kept in this browser, so it still opens after a reload.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Boulevardier" })).toBeVisible();

    // The token travels in a POST body only, never in an address.
    expect(urls.filter((url) => url.includes(editToken))).toEqual([]);
  } finally {
    await sql`delete from drinks where id = ${id}`;
    await sql.end();
  }
});

test("exporting a backup downloads the drinks this browser holds", async ({ page }) => {
  const saved = {
    id: "e2eexport1",
    editToken: "token-e2eexport1",
    name: { cn: "花花公子", en: "Boulevardier" },
    createdAt: new Date().toISOString(),
    mood: "unwind",
  };
  await page.addInitScript((item) => localStorage.setItem("moodshaker:drinks", JSON.stringify([item])), saved);

  await page.goto("/en");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export backup" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^moodshaker-backup-\d{4}-\d{2}-\d{2}\.json$/);

  const { readFile } = await import("node:fs/promises");
  const body = JSON.parse(await readFile((await file.path())!, "utf8"));
  expect(body.kind).toBe("moodshaker-backup");
  expect(body.drinks).toHaveLength(1);
  expect(body.drinks[0]).toMatchObject({ id: saved.id, editToken: saved.editToken });
  await expect(page.getByText("Backup saved")).toBeVisible();
});

test("menu filters combine, and each link keeps the others", async ({ page }) => {
  await page.goto("/en/gallery");
  const tiles = page.locator('a[href*="/en/cocktail/"]');
  await expect(tiles.first()).toBeVisible();
  const total = await tiles.count();
  expect(total).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Refine" }).click();
  await page.getByRole("navigation", { name: "Strength" }).getByRole("link", { name: "Light", exact: true }).click();
  await expect(page).toHaveURL(/alcohol=low/);
  await expect.poll(() => tiles.count()).toBeLessThan(total);

  await page.getByRole("navigation", { name: "Flavour" }).getByRole("link", { name: "Bitter", exact: true }).click();
  await expect(page).toHaveURL(/alcohol=low/);
  await expect(page).toHaveURL(/flavor=bitter/);

  await page.getByRole("navigation", { name: "Mood" }).getByRole("link", { name: "Quiet night", exact: true }).click();
  await expect(page).toHaveURL(/mood=reflect/);
  await expect(page).toHaveURL(/alcohol=low/);
  await expect(page).toHaveURL(/flavor=bitter/);

  // Turning one filter off leaves the other two on.
  await page.getByRole("navigation", { name: "Strength" }).getByRole("link", { name: "All", exact: true }).click();
  await expect(page).not.toHaveURL(/alcohol=/);
  await expect(page).toHaveURL(/mood=reflect/);
  await expect(page).toHaveURL(/flavor=bitter/);
});

test("shake another brings the last order back whole, on its final question", async ({ page }) => {
  const last = { mood: "reflect", strength: "strong", spirits: ["whiskey"], skill: "beginner", style: "creative", notes: "no mint" };
  await page.addInitScript((order) => localStorage.setItem("moodshaker:last-order", JSON.stringify(order)), last);

  await page.goto("/en/questions?again=1");
  await expect(page.getByRole("heading", { name: "Last one: classic or new?" })).toBeVisible();
  await expect(page.getByRole("radio", { name: /Creative/ })).toBeChecked();
  await expect(page.locator("#notes")).toHaveValue("no mint");

  // The earlier answers sit above the controls, and each leads back to its question.
  await page.getByRole("button", { name: "Quiet night" }).click();
  await expect(page.getByRole("heading", { name: "How's tonight?" })).toBeVisible();
  await expect(page.getByRole("radio", { name: /Quiet night/ })).toBeChecked();
});

test("a public drink page copies its own address", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/cocktail/boulevardier");
  await expect(page.getByRole("heading", { level: 1, name: "Boulevardier" })).toBeVisible();

  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(copied).pathname).toBe("/en/cocktail/boulevardier");

  // The confirmation lets go and the button returns to its label.
  await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
});

test("ingredients can be ticked off while pouring, and the ticks stay in the page", async ({ page }) => {
  await page.goto("/en/cocktail/boulevardier");
  const boxes = page.getByRole("checkbox");
  await expect(boxes.first()).toBeVisible();
  expect(await boxes.count()).toBeGreaterThan(1);

  await boxes.first().check();
  await expect(boxes.first()).toBeChecked();
  await expect(boxes.nth(1)).not.toBeChecked();

  await boxes.first().uncheck();
  await expect(boxes.first()).not.toBeChecked();

  // A tick belongs to this visit only: nothing is written to storage.
  await boxes.first().check();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toMatch(/check|ingredient/i);
  await page.reload();
  await expect(boxes.first()).not.toBeChecked();
});

test("a sent order is kept as answers only, never with a key", async ({ page }) => {
  const id = `e2eagain${Date.now().toString(36)}`;
  const editToken = `token-${id}`;
  // The model is never reached: the order is answered here.
  await page.route("**/api/drinks", (route) =>
    route.fulfill({
      json: {
        ok: true,
        data: { drink: { id, recipe: { name: { cn: "花花公子", en: "Boulevardier" } }, mood: "reflect" }, editToken },
      },
    }),
  );
  await page.route("**/api/drinks/*", (route) =>
    route.fulfill({ status: 404, json: { ok: false, error: { code: "NOT_FOUND" } } }),
  );

  await page.goto("/en/questions?mood=reflect");
  await page.getByText("Strong", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your home bar" })).toBeVisible();
  await page.getByText("Beginner", { exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Last one: classic or new?" })).toBeVisible();
  await page.getByText("Classic", { exact: true }).click();
  await page.locator("#notes").fill("no mint");
  await page.getByRole("button", { name: /Ask the bartender/ }).click();
  await page.waitForURL(/\/en\/drink\//);

  const stored = await page.evaluate(() => localStorage.getItem("moodshaker:last-order"));
  expect(JSON.parse(stored!)).toMatchObject({
    mood: "reflect",
    strength: "strong",
    spirits: [],
    skill: "beginner",
    style: "classic",
    notes: "no mint",
  });
  expect(stored).not.toContain(editToken);
});

test("a pour whose stream drops is picked up on its page once it lands", async ({ page }) => {
  const id = `e2epour${Date.now().toString(36)}`;
  const editToken = `token-${id}`;
  // The stream sends `accepted` and then drops, as on a locked phone.
  await page.route("**/api/drinks", (route) =>
    route.fulfill({
      status: 200,
      headers: { "Content-Type": "text/event-stream; charset=utf-8" },
      body:
        `event: accepted\ndata: ${JSON.stringify({ id, editToken })}\n\n` +
        `event: stage\ndata: ${JSON.stringify({ stage: "drafting", attempt: 1, elapsedMs: 5 })}\n\n`,
    }),
  );
  // The first reads (the claim, then a poll) find it still being made; then the drink is in.
  let reads = 0;
  await page.route("**/api/drinks/*", (route) => {
    reads += 1;
    expect(route.request().postDataJSON()).toEqual({ editToken });
    if (reads <= 2) return route.fulfill({ status: 409, json: { ok: false, error: { code: "POUR_PENDING" } } });
    return route.fulfill({
      json: {
        ok: true,
        data: {
          id,
          recipe: sampleRecipe,
          imageUrl: null,
          thumbnailUrl: null,
          slug: null,
          published: false,
          mood: "reflect",
          closestStrong: false,
        },
      },
    });
  });
  await page.route("**/api/drinks/*/image", (route) =>
    route.fulfill({ status: 502, json: { ok: false, error: { code: "IMAGE_FAILED" } } }),
  );

  await page.goto("/en/questions?mood=reflect");
  await page.getByText("Strong", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your home bar" })).toBeVisible();
  await page.getByText("Beginner", { exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Last one: classic or new?" })).toBeVisible();
  await page.getByText("Classic", { exact: true }).click();
  await page.getByRole("button", { name: /Ask the bartender/ }).click();

  await page.waitForURL(new RegExp(`/en/drink/${id}$`));
  await expect(page.getByText(/^Still shaking\./)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Dusk Gin & Tonic" })).toBeVisible({ timeout: 15_000 });
  expect(reads).toBeGreaterThanOrEqual(3);
  expect(page.url()).not.toContain(editToken);

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("moodshaker:drinks") ?? "[]"));
  expect(saved[0]).toMatchObject({ id, editToken, name: { en: "Dusk Gin & Tonic" } });
});

test("riff on this carries a published cocktail into the questionnaire", async ({ page }) => {
  await page.goto("/en/cocktail/boulevardier");
  await expect(page.getByRole("heading", { level: 1, name: "Boulevardier" })).toBeVisible();

  await page.getByRole("link", { name: "Riff on this drink" }).click();
  await expect(page).toHaveURL(/\/en\/questions\?remix=boulevardier$/);
  await expect(page.getByText("Riffing on Boulevardier")).toBeVisible();
  await expect(page.getByRole("radio", { name: /Creative/ })).toBeChecked();
  await expect(page.locator("#notes")).toHaveValue(/Inspired by Boulevardier/);
});

test("gallery and catalog API support ingredient search and pantry insights", async ({ page }) => {
  await page.goto("/en/gallery");
  const search = page.getByRole("searchbox");
  await search.fill("Campari");
  await expect(page.getByRole("link", { name: /Boulevardier/ }).first()).toBeVisible();

  const res = await page.request.get("/api/catalog?lang=en&q=Campari&pantryInsight=1&pantry=whiskey");
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.ok).toBe(true);
  expect(body.data.drinks.some((d: { slug: string }) => d.slug === "boulevardier")).toBe(true);
  expect(body.data.pantryInsight.totalCatalog).toBeGreaterThan(0);
  expect(JSON.stringify(body)).not.toMatch(/editToken/i);
});

test("detail sheet pantry status, volume scaling, star rating, and single-portal My Bar drawer", async ({ page }) => {
  await page.goto("/en/cocktail/boulevardier");
  await expect(page.getByText(/Calls for Whiskey/)).toBeVisible();
  await page.getByRole("button", { name: "I have this" }).click();
  await expect(page.getByText(/Whiskey is in your pantry/)).toBeVisible();

  // Star rating persists in local tasting log.
  await page.getByRole("button", { name: "Personal rating: 5/5" }).click();
  await expect(page.getByRole("button", { name: "Personal rating: 5/5" })).toHaveAttribute("aria-pressed", "true");

  // Volume scales when switching to 2x.
  const oneServe = page.getByText(/~\d+ ml/);
  await expect(oneServe).toBeVisible();
  const initialVol = await oneServe.textContent();
  await page.getByRole("tab", { name: "2×" }).click();
  await expect(oneServe).not.toHaveText(initialVol!);

  // Opening My Bar opens exactly one sheet portal (no duplicate sheet portals).
  await page.getByRole("button", { name: "My Bar" }).first().click();
  await expect(page.getByRole("dialog", { name: "Your Private Bar" })).toHaveCount(1);
  await page.getByRole("tab", { name: /Home Pantry/ }).click();
  await expect(page.getByText("NEXT BOTTLE TO STOCK")).toBeVisible();
});

test("deleting a private drink from My Bar removes it from Postgres and keeps token out of URLs", async ({ page }) => {
  test.skip(!process.env.DATABASE_URL, "needs DATABASE_URL to plant a private drink");
  const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  const id = `e2edel${Date.now().toString(36)}`;
  const editToken = `token-${id}`;
  const hash = createHash("sha256").update(editToken).digest("hex");
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));

  try {
    await sql`
      insert into drinks (id, edit_token_hash, "order", recipe, base_spirit, mood, alcohol_level, flavor_profiles)
      select ${id}, ${hash}, "order", recipe, base_spirit, mood, alcohol_level, flavor_profiles
      from drinks where id = 'seed-boulevardier'`;

    await page.addInitScript(
      (saved) => localStorage.setItem("moodshaker:drinks", JSON.stringify([saved])),
      { id, editToken, name: { cn: "待删除测试酒", en: "Delete Test Drink" }, createdAt: new Date().toISOString() },
    );

    await page.goto("/en");
    await page.getByRole("button", { name: "My Bar" }).first().click();
    await expect(page.getByRole("link", { name: /Delete Test Drink/ })).toBeVisible();
    await page.getByRole("button", { name: "Delete private drink" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("link", { name: /Delete Test Drink/ })).toHaveCount(0);

    const remaining = await sql`select id from drinks where id = ${id}`;
    expect(remaining).toHaveLength(0);
    expect(urls.filter((url) => url.includes(editToken))).toEqual([]);
  } finally {
    await sql`delete from drinks where id = ${id}`;
    await sql.end();
  }
});
