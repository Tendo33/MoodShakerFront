import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { sampleRecipe } from "../fixtures/recipe";

test("redirects to a locale and carries the mood into the order", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/(cn|en)$/);

  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1, name: "What's the mood tonight?" })).toBeAttached();
  await page.getByRole("button", { name: "Quiet", exact: true }).click();
  await expect(page.getByRole("button", { name: "Quiet", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Shake one for this mood" }).click();

  await expect(page).toHaveURL(/\/en\/questions\?mood=reflect/);
  await expect(page.getByRole("radio", { name: "Quiet", exact: true })).toBeChecked();
  // The usual answers are picked already, so the order can go as it is.
  await expect(page.getByRole("radio", { name: "Light", exact: true })).toBeChecked();
  await expect(page.getByRole("button", { name: "Ask the bartender" })).toBeEnabled();
});

test("menu lists the seeded drinks and opens a detail page", async ({ page }) => {
  await page.goto("/en/gallery");
  await expect(page.getByRole("heading", { level: 1, name: "The menu" })).toBeVisible();
  await page.getByRole("link", { name: /Boulevardier/ }).first().click();
  await expect(page).toHaveURL(/\/en\/cocktail\/boulevardier$/);
  await expect(page.getByRole("heading", { level: 1, name: "Boulevardier" })).toBeVisible();
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
});

test("a private drink without its token explains itself", async ({ page }) => {
  await page.goto("/en/drink/doesnotexist");
  await expect(page.getByRole("heading", { name: "We can't find this drink" })).toBeVisible();
});

test("a refresh part-way through the order keeps the answers", async ({ page }) => {
  await page.goto("/en/questions?mood=reflect");
  await page.getByRole("radio", { name: "Strong", exact: true }).check();
  await page.getByRole("radio", { name: "Celebrate", exact: true }).check();
  await page.locator("#notes").fill("no mint");

  await page.reload();
  await expect(page.getByRole("radio", { name: "Strong", exact: true })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Celebrate", exact: true })).toBeChecked();
  await expect(page.locator("#notes")).toHaveValue("no mint");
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
    await expect(page.getByText("It can go on the public menu once it has a photo.")).toBeVisible();

    await sql`
      update drinks set image_url = seed.image_url, thumbnail_url = seed.thumbnail_url
      from drinks seed where seed.id = 'seed-boulevardier' and drinks.id = ${id}`;
    await page.reload();
    await page.getByRole("button", { name: "Add to the public menu" }).click();
    await expect(page.getByText("This drink is on the public menu.")).toBeVisible();

    // The seed already owns /cocktail/boulevardier, so this copy gets a suffixed address.
    const publicPath = await page.getByRole("link", { name: "View public page" }).getAttribute("href");
    expect(publicPath).toMatch(/\/en\/cocktail\/boulevardier-.+/);
    expect((await page.request.get(publicPath!)).status()).toBe(200);

    await page.getByRole("button", { name: "Take it off the menu" }).click();
    const withdraw = page.getByRole("dialog");
    await expect(withdraw.getByText("The public link stops working.")).toBeVisible();
    await withdraw.getByRole("button", { name: "Keep it there" }).click();
    await expect(page.getByText("This drink is on the public menu.")).toBeVisible();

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
  await page.getByRole("button", { name: /^My Bar/ }).click();
  await page.getByRole("tab", { name: /Poured/ }).click();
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

  await page.getByText("More filters").click();
  await page.getByRole("navigation", { name: "Strength" }).getByRole("link", { name: "Light", exact: true }).click();
  await expect(page).toHaveURL(/alcohol=low/);
  await expect.poll(() => tiles.count()).toBeLessThan(total);

  await page.getByRole("navigation", { name: "Flavour" }).getByRole("link", { name: "Bitter", exact: true }).click();
  await expect(page).toHaveURL(/alcohol=low/);
  await expect(page).toHaveURL(/flavor=bitter/);

  await page.getByRole("navigation", { name: "By mood" }).getByRole("link", { name: "Quiet", exact: true }).click();
  await expect(page).toHaveURL(/mood=reflect/);
  await expect(page).toHaveURL(/alcohol=low/);
  await expect(page).toHaveURL(/flavor=bitter/);

  // Turning one filter off leaves the other two on.
  await page.getByRole("navigation", { name: "Strength" }).getByRole("link", { name: "All", exact: true }).click();
  await expect(page).not.toHaveURL(/alcohol=/);
  await expect(page).toHaveURL(/mood=reflect/);
  await expect(page).toHaveURL(/flavor=bitter/);
});

test("shake another brings the last order back whole", async ({ page }) => {
  const last = { mood: "reflect", strength: "strong", spirits: ["whiskey"], skill: "beginner", style: "creative", notes: "no mint" };
  await page.addInitScript((order) => localStorage.setItem("moodshaker:last-order", JSON.stringify(order)), last);

  await page.goto("/en/questions?again=1");
  await expect(page.getByText("These are the answers from your last order. Change anything.")).toBeVisible();
  for (const name of ["Quiet", "Strong", "Beginner", "Creative"]) {
    await expect(page.getByRole("radio", { name, exact: true })).toBeChecked();
  }
  await expect(page.getByRole("checkbox", { name: "Whiskey" })).toBeChecked();
  await expect(page.locator("#notes")).toHaveValue("no mint");
});

test("a public drink page copies its own address", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/cocktail/boulevardier");
  await expect(page.getByRole("heading", { level: 1, name: "Boulevardier" })).toBeVisible();

  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByText("Link copied", { exact: true }).first()).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(copied).pathname).toBe("/en/cocktail/boulevardier");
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
  await page.getByRole("radio", { name: "Strong", exact: true }).check();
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
        `event: stage\ndata: ${JSON.stringify({ stage: "drafting", attempt: 1, elapsedMs: 5 })}\n\n` +
        `event: partial\ndata: ${JSON.stringify({ field: "name", value: "Dusk Gin & Tonic" })}\n\n`,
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
  await page.getByRole("radio", { name: "Strong", exact: true }).check();
  await page.getByRole("button", { name: /Ask the bartender/ }).click();

  await page.waitForURL(new RegExp(`/en/drink/${id}$`));
  await expect(page.getByText("Still being made").first()).toBeVisible();
  // The name written before the drop stays up while the page waits for the rest.
  await expect(page.getByRole("heading", { level: 1, name: "Dusk Gin & Tonic" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Make it with me" })).toBeVisible({ timeout: 15_000 });
  expect(reads).toBeGreaterThanOrEqual(3);
  expect(page.url()).not.toContain(editToken);

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("moodshaker:drinks") ?? "[]"));
  expect(saved[0]).toMatchObject({ id, editToken, name: { en: "Dusk Gin & Tonic" } });
});

test("a published drink can be the inspiration for a new one", async ({ page }) => {
  await page.goto("/en/cocktail/boulevardier");
  await page.getByRole("link", { name: "Make one to my taste" }).click();
  await expect(page).toHaveURL(/\/en\/questions\?remix=boulevardier$/);
  await expect(page.getByText("A new drink inspired by Boulevardier.")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Creative", exact: true })).toBeChecked();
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

test("shelf status, servings, rating and My Bar work together on a recipe", async ({ page }) => {
  await page.goto("/en/cocktail/boulevardier");
  await expect(page.getByText("You need a bottle of whiskey.")).toBeVisible();
  await page.getByRole("button", { name: "I have one" }).click();
  await expect(page.getByText(/You have the whiskey/)).toBeVisible();

  const five = page.getByRole("button", { name: "5 out of 5" });
  await five.click();
  await expect(five).toHaveAttribute("aria-pressed", "true");

  const volume = page.getByText(/^About \d+ ml/);
  const one = await volume.textContent();
  await page.getByText("×2", { exact: true }).click();
  await expect(volume).not.toHaveText(one!);

  await page.getByRole("button", { name: /^My Bar/ }).click();
  const bar = page.getByRole("dialog", { name: "My Bar" });
  await expect(bar).toHaveCount(1);
  await bar.getByRole("tab", { name: /Shelf/ }).click();
  await expect(bar.getByRole("checkbox", { name: "Whiskey" })).toBeChecked();
  await expect(bar.getByRole("button", { name: "Add to shelf" })).toBeVisible();
});

test("guided mixing puts the amounts beside the step and moves with the keyboard", async ({ page }) => {
  await page.goto("/en/cocktail/boulevardier");
  await page.getByRole("button", { name: "Make it with me" }).click();
  const guide = page.getByRole("dialog");
  await expect(guide.getByText("Step 1 of 4")).toBeVisible();
  // Step one of this drink pours all three bottles.
  await expect(guide.getByRole("listitem").filter({ hasText: "Campari" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(guide.getByText("Step 2 of 4")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(guide.getByText("Step 1 of 4")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(guide).toHaveCount(0);
});

test("a failed pour keeps the answers and can be sent again", async ({ page }) => {
  await page.route("**/api/drinks", (route) =>
    route.fulfill({ status: 429, json: { ok: false, error: { code: "RATE_LIMITED" } } }),
  );
  await page.goto("/en/questions?mood=spark");
  await page.locator("#notes").fill("no mint");
  await page.getByRole("button", { name: "Ask the bartender" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "a lot of rounds" })).toBeVisible();
  await expect(page.locator("#notes")).toHaveValue("no mint");
  await expect(page.getByRole("button", { name: "Ask the bartender" })).toBeEnabled();
});

test("no page scrolls sideways on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ["", "/questions", "/gallery", "/cocktail/hot-toddy", "/drink/doesnotexist"]) {
    for (const locale of ["cn", "en"]) {
      await page.goto(`/${locale}${path}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${locale}${path}`).toBeLessThanOrEqual(320);
    }
  }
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
    await page.getByRole("button", { name: /^My Bar/ }).click();
    const bar = page.getByRole("dialog", { name: "My Bar" });
    await bar.getByRole("tab", { name: /Poured/ }).click();
    await expect(bar.getByRole("link", { name: /Delete Test Drink/ })).toBeVisible();
    await bar.getByRole("button", { name: "Delete Delete Test Drink" }).click();
    await bar.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(bar.getByRole("link", { name: /Delete Test Drink/ })).toHaveCount(0);

    const remaining = await sql`select id from drinks where id = ${id}`;
    expect(remaining).toHaveLength(0);
    expect(urls.filter((url) => url.includes(editToken))).toEqual([]);
  } finally {
    await sql`delete from drinks where id = ${id}`;
    await sql.end();
  }
});
