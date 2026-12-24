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
  await page.locator("#main").getByRole("link", { name: "Make a drink" }).click();

  await expect(page).toHaveURL(/\/en\/questions\?mood=reflect/);
  await expect(page.getByRole("radio", { name: "Quiet", exact: true })).toBeChecked();
  // The usual answers are picked already, so the order can go as it is.
  await expect(page.getByRole("radio", { name: "Light", exact: true })).toBeChecked();
  await expect(page.getByRole("button", { name: "Order", exact: true })).toBeEnabled();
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
    await page.getByRole("radio", { name: "×4" }).check({ force: true });
    await page.getByRole("button", { name: "Add to the public menu" }).click();
    await expect(page.getByText("This drink is on the public menu.")).toBeVisible();
    await expect(page.getByRole("radio", { name: "×4" })).toBeChecked();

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

test("a photograph that outlasts its request is waited for, also after a reload, and asked for once", async ({ page }) => {
  test.skip(!process.env.DATABASE_URL, "needs DATABASE_URL to plant a private drink");
  const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  const id = `e2ew${Date.now().toString(36)}`;
  const editToken = `token-${id}`;
  try {
    await sql`
      insert into drinks (id, edit_token_hash, "order", recipe, base_spirit, mood, alcohol_level, flavor_profiles)
      select ${id}, ${createHash("sha256").update(editToken).digest("hex")}, "order", recipe, base_spirit, mood, alcohol_level, flavor_profiles
      from drinks where id = 'seed-boulevardier'`;
    const [seed] = await sql`select image_url, thumbnail_url, recipe from drinks where id = 'seed-boulevardier'`;
    await page.addInitScript(
      (saved) => localStorage.setItem("moodshaker:drinks", JSON.stringify([saved])),
      { id, editToken, name: { cn: "花花公子", en: "Boulevardier" }, createdAt: new Date().toISOString() },
    );
    let ready = false;
    const asked: Record<string, unknown>[] = [];
    await page.route(`**/api/drinks/${id}/image`, (route) => {
      asked.push(route.request().postDataJSON());
      const drink = { id, recipe: seed.recipe, slug: null, published: false, mood: "blue", closestStrong: false };
      return route.fulfill({
        json: {
          ok: true,
          data: ready
            ? { ...drink, imageUrl: seed.image_url, thumbnailUrl: seed.thumbnail_url }
            : { ...drink, imageUrl: null, thumbnailUrl: null, photoPending: true },
        },
      });
    });

    await page.goto(`/en/drink/${id}`);
    await expect(page.getByText("Taking the photo")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Taking the photo")).toBeVisible();
    ready = true;
    await expect(page.getByRole("img", { name: "Boulevardier" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Taking the photo")).toBeHidden();
    expect(asked[0]).toEqual({ editToken, ifMissing: true });
    expect(asked.slice(1).every((body) => body.watch === true)).toBe(true);
  } finally {
    await sql`delete from drinks where id = ${id}`;
    await sql.end();
  }
});

test("a link to the menu answers at once when the menu takes its time", async ({ page }) => {
  await page.goto("/cn");
  const link = page.getByRole("link", { name: "看完整酒单" });
  await link.scrollIntoViewIfNeeded();
  await page.waitForLoadState("networkidle");
  await page.route(/\/cn\/gallery\?.*_rsc=/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    await route.continue();
  });
  await link.click();
  await expect(link).toHaveCSS("opacity", "0.5", { timeout: 1_000 });
  await expect(page).toHaveURL(/\/cn\/gallery$/);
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

test("a way into the menu from outside it starts without the old search", async ({ page }) => {
  await page.goto("/en/gallery");
  const search = page.getByRole("main").getByRole("searchbox");
  await search.fill("negroni");
  await expect(page).toHaveURL(/q=negroni/);

  await page.getByRole("contentinfo").getByRole("link", { name: "Alcohol-free" }).click();
  await expect(page).toHaveURL(/\/en\/gallery\?[^#]*none/);
  await expect(search).toHaveValue("");
  await expect(page.locator('main a[href*="/en/cocktail/"]').first()).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page).not.toHaveURL(/q=/);
});

test("Back and Forward bring the menu's search with them", async ({ page }) => {
  await page.goto("/en/gallery");
  const search = page.getByRole("main").getByRole("searchbox");
  await search.fill("gin");
  await expect(page).toHaveURL(/q=gin/);
  await page.getByRole("navigation", { name: "By mood" }).getByRole("link", { name: "Low", exact: true }).click();
  await expect(page).toHaveURL(/mood=blue&q=gin/);
  await expect(search).toHaveValue("gin");
  await search.fill("");
  await expect(page).not.toHaveURL(/q=/);

  await page.goBack();
  await expect(search).toHaveValue("gin");
  await page.waitForTimeout(400);
  await expect(page).toHaveURL(/\/en\/gallery\?q=gin$/);
  await page.goForward();
  await expect(page).toHaveURL(/mood=blue/);
  await expect(search).toHaveValue("");
});

test("what is typed and sorted while a filter is on its way stays", async ({ page }) => {
  await page.goto("/en/gallery");
  const search = page.getByRole("main").getByRole("searchbox");
  await search.fill("gi");
  await expect(page).toHaveURL(/q=gi/);
  await page.route(/[?&]_rsc=/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.getByRole("navigation", { name: "By mood" }).getByRole("link", { name: "Unwind", exact: true }).click();
  await search.fill("gin");
  await page.getByText("Strongest first").click();
  await page.waitForTimeout(400);
  await expect(page).toHaveURL(/mood=unwind/);
  await expect(page).toHaveURL(/q=gin&sort=strong/);
  await expect(search).toHaveValue("gin");
  const strongest = page.getByRole("radio", { name: "Strongest first" });
  await expect(strongest).toBeChecked();

  await page.unroute(/[?&]_rsc=/);
  await page.goBack();
  await expect(page).not.toHaveURL(/mood=/);
  await expect(strongest).toBeChecked();
  await expect(search).toHaveValue("gin");
});

test("My Bar turns on what can be made as often as it is asked", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("moodshaker:pantry", JSON.stringify(["gin"])));
  await page.goto("/en/gallery");
  const canMake = page.getByRole("main").getByRole("button", { name: /^I can make/ });
  for (let time = 0; time < 2; time++) {
    await page.getByRole("banner").getByRole("button", { name: /My Bar/ }).click();
    await page.getByRole("tab", { name: /Shelf/ }).click();
    await page.getByRole("dialog").locator('a[href$="mybar=1"]').click();
    await expect(canMake).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/mybar=1/);
    await canMake.click();
    await expect(canMake).toHaveAttribute("aria-pressed", "false");
    await expect(page).not.toHaveURL(/mybar/);
  }
});

test("the focus returns with Back, and stays out of the way of a new visit", async ({ page }) => {
  await page.goto("/en/gallery");
  const drink = page.locator('main a[href="/en/cocktail/boulevardier"]').first();
  await drink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/boulevardier/);
  await page.goBack();
  await expect(drink).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/boulevardier/);
  await page.getByRole("main").getByRole("link", { name: "Whiskey", exact: true }).click();
  await expect(page).toHaveURL(/spirit=whiskey/);
  await page.waitForTimeout(600);
  await expect(drink).not.toBeFocused();

  // By way of a similar drink, "Back to the menu" opens it anew and still finds the place.
  await drink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/boulevardier/);
  await page.locator('main a[href*="/en/cocktail/"]').first().click();
  await expect(page).not.toHaveURL(/boulevardier/);
  await page.getByRole("link", { name: "Back to the menu" }).click();
  await expect(page).toHaveURL(/gallery/);
  await expect(drink).toBeFocused();
});

test("a timer that ran out on another page is shown as done, without a late ring", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    const counted = window as unknown as { rings: number };
    counted.rings = 0;
    window.AudioContext = class { constructor() { counted.rings++; throw new Error("no sound here"); } } as unknown as typeof AudioContext;
  });
  await page.goto("/en/cocktail/boulevardier");
  await page.getByRole("button", { name: /Time 30/ }).click();
  await page.getByRole("banner").getByRole("link", { name: "Menu", exact: true }).click();
  await expect(page).toHaveURL(/gallery/);
  await page.clock.runFor(40_000);
  await page.goBack();
  await expect(page).toHaveURL(/boulevardier/);
  await page.clock.runFor(1_000);
  await expect(page.getByRole("main").getByText("Time’s up").or(page.getByRole("main").getByText("Time's up")).first()).toBeVisible();
  const rings = () => page.evaluate(() => (window as unknown as { rings: number }).rings);
  expect(await rings()).toBe(0);

  // Back before it runs out, it rings.
  await page.getByRole("button", { name: "Restart timer" }).click();
  await page.getByRole("button", { name: /Time 30/ }).click();
  await page.getByRole("banner").getByRole("link", { name: "Menu", exact: true }).click();
  await expect(page).toHaveURL(/gallery/);
  await page.clock.runFor(5_000);
  await page.goBack();
  await expect(page).toHaveURL(/boulevardier/);
  await page.clock.runFor(30_000);
  expect(await rings()).toBe(1);
});

test("a note the browser refuses to keep is not called saved", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("full");
    };
  });
  await page.goto("/en/cocktail/boulevardier");
  const note = page.getByRole("main").getByRole("textbox");
  await note.fill("less syrup");
  await note.blur();
  await expect(note).toHaveValue("less syrup");
  await expect(page.getByText("Note saved in this browser")).toHaveCount(0);
  await expect(page.getByText("This browser could not save the note", { exact: false })).toBeVisible();
});

test("a printed recipe leaves no gap above the photograph", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 1800 });
  await page.goto("/en/cocktail/boulevardier");
  await page.emulateMedia({ media: "print" });
  expect(await page.locator(".side").evaluate((side) => getComputedStyle(side).marginTop)).toBe("0px");
});

test("shake another brings the last order back whole", async ({ page }) => {
  const last = { mood: "reflect", strength: "strong", spirits: ["whiskey"], skill: "beginner", style: "creative", notes: "no mint" };
  await page.addInitScript((order) => localStorage.setItem("moodshaker:last-order", JSON.stringify(order)), last);

  await page.goto("/en/questions?again=1");
  await expect(page.getByText("Filled in from your last order.")).toBeVisible();
  for (const name of ["Quiet", "Strong", "Beginner", "New"]) {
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
  await expect(page.getByText("Copied", { exact: true }).filter({ visible: true }).first()).toBeVisible();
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
  await page.getByRole("button", { name: "Order", exact: true }).click();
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
  await page.getByRole("button", { name: "Order", exact: true }).click();

  await page.waitForURL(new RegExp(`/en/drink/${id}$`));
  await expect(page.getByText("Still being made").first()).toBeVisible();
  // The name written before the drop stays up while the page waits for the rest.
  await expect(page.getByRole("heading", { level: 1, name: "Dusk Gin & Tonic" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Step by step" })).toBeVisible({ timeout: 15_000 });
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
  await expect(page.getByRole("radio", { name: "New", exact: true })).toBeChecked();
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
  await page.getByRole("button", { name: "Step by step" }).click();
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
  await page.getByRole("button", { name: "Order", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Too many orders" })).toBeVisible();
  await expect(page.locator("#notes")).toHaveValue("no mint");
  await expect(page.getByRole("button", { name: "Order", exact: true })).toBeEnabled();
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

test("a pour that fails after its page was left says so, and can be tried again", async ({ page }) => {
  // A stream that stays open until the test ends it.
  await page.addInitScript(() => {
    const send = window.fetch;
    window.fetch = (input, init) => {
      if (String(input) !== "/api/drinks") return send(input, init);
      const frame = (event: string, data: object) => new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      const body = new ReadableStream({
        start(stream) {
          stream.enqueue(frame("accepted", { id: "e2efail", editToken: "token-e2efail" }));
          stream.enqueue(frame("partial", { field: "name", value: "Dusk Gin & Tonic" }));
          window.addEventListener("fail-pour", () => stream.enqueue(frame("error", { code: "PROVIDER_FAILED" })));
        },
      });
      return Promise.resolve(new Response(body, { headers: { "Content-Type": "text/event-stream" } }));
    };
  });
  await page.route("**/api/drinks/*", (route) => route.fulfill({ status: 409, json: { ok: false, error: { code: "POUR_PENDING" } } }));
  await page.goto("/en/questions");
  await page.getByRole("button", { name: "Order", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/drink\/e2efail$/);
  await page.getByRole("navigation").getByRole("link", { name: "Menu" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "The menu" })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("fail-pour")));

  await expect(page.getByText("“Dusk Gin & Tonic” didn't work out.")).toBeVisible();
  await page.getByRole("button", { name: /^My bar/i }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: /Dusk Gin & Tonic.*try again/i })).toBeVisible();
  // A backup made while it was pouring brings its placeholder back: still one drink.
  await page.evaluate(() => {
    localStorage.setItem("moodshaker:drinks", JSON.stringify([{ id: "e2efail", editToken: "token-e2efail", name: { cn: "", en: "" }, createdAt: new Date().toISOString() }]));
    window.dispatchEvent(new StorageEvent("storage", { key: "moodshaker:drinks" }));
  });
  await expect(page.locator('[role=dialog] a[href="/en/drink/e2efail"]')).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "The recipe wasn't finished" })).toBeVisible();
});

test("a search the filters leave empty offers the whole menu", async ({ page }) => {
  await page.goto("/en/gallery?spirit=whiskey");
  await page.getByRole("searchbox").fill("gin and tonic");
  await expect(page.getByText("Nothing matches “gin and tonic” with these filters.")).toBeVisible();
  await page.getByRole("link", { name: "Search the whole menu" }).click();
  await expect(page).toHaveURL(/\/en\/gallery\?q=gin\+and\+tonic$/);
  await expect(page.getByRole("searchbox")).toHaveValue("gin and tonic");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await expect(page.locator(".shelf li")).not.toHaveCount(0);
});

test("the way to the whole menu works twice, and keeps what is typed meanwhile", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("moodshaker:pantry", JSON.stringify(["whiskey"])));
  await page.goto("/en/gallery?spirit=whiskey");
  const search = page.getByRole("searchbox");
  const whole = page.getByRole("link", { name: "Search the whole menu" });
  await search.fill("dusk berries");
  await expect(whole).toBeVisible();
  await page.route(/[?&]_rsc=/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await whole.click();
  await search.fill("dusk berrie");
  await expect(page).not.toHaveURL(/spirit=/);
  await page.waitForTimeout(400);
  await expect(search).toHaveValue("dusk berrie");

  await search.fill("dusk berries");
  const canMake = page.getByRole("main").getByRole("button", { name: /^I can make/ });
  await canMake.click();
  await whole.click();
  await expect(canMake).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".shelf li")).not.toHaveCount(0);

  // From a later page of the menu the search is a new one, with the focus still in it.
  const { data } = await (await page.request.get("/api/catalog?lang=en&limit=1&spirit=whiskey")).json();
  await page.goto(`/en/gallery?spirit=whiskey&cursor=${encodeURIComponent(data.nextCursor)}`);
  await search.fill("dusk berries");
  await whole.click();
  await expect(page).not.toHaveURL(/cursor=/);
  await expect(search).toBeFocused();
});

test("an order chosen just before opening a drink is there on the way back", async ({ page }) => {
  await page.goto("/en/gallery");
  await page.waitForTimeout(500);
  // No waiting in between, as no guest would.
  await page.evaluate(async () => {
    [...document.querySelectorAll("main label")].find((label) => label.textContent === "Strongest first")!.querySelector("input")!.click();
    await new Promise((resolve) => setTimeout(resolve, 50));
    document.querySelector<HTMLAnchorElement>('main a[href="/en/cocktail/boulevardier"]')!.click();
  });
  await expect(page).toHaveURL(/boulevardier/);
  await page.goBack();
  await expect(page.getByRole("radio", { name: "Strongest first" })).toBeChecked();
});

test("a retry sends its own order while another waits, and that one is still on the form", async ({ page }) => {
  await page.addInitScript(() => {
    const send = window.fetch;
    const sent: string[] = [];
    Object.assign(window, { sent });
    window.fetch = (input, init) => {
      if (String(input) !== "/api/drinks") return send(input, init);
      const { notes } = JSON.parse(String(init!.body)) as { notes: string };
      sent.push(notes);
      if (notes === "second") return new Promise((resolve) => window.addEventListener("refuse", () => resolve(Response.json({ ok: false, error: { code: "RATE_LIMITED" } }, { status: 429 }))));
      const frame = (event: string, data: object) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
      const id = `e2eretry${sent.length}`;
      const body = frame("accepted", { id, editToken: `token-${id}` }) + frame("error", { code: "PROVIDER_FAILED" });
      return Promise.resolve(new Response(body, { headers: { "Content-Type": "text/event-stream" } }));
    };
  });
  await page.route("**/api/drinks/*", (route) => route.fulfill({ status: 409, json: { ok: false, error: { code: "POUR_PENDING" } } }));
  const order = page.getByRole("button", { name: "Order", exact: true });
  await page.goto("/en/questions");
  await page.locator("#notes").fill("first");
  await order.click();
  await expect(page).toHaveURL(/e2eretry1$/);
  await page.locator('main a[href*="again=1"]').click();
  await page.locator("#notes").fill("second");
  await order.click();
  await page.goBack();
  await expect(page).toHaveURL(/e2eretry1$/);
  await page.getByRole("main").getByRole("button", { name: /again/i }).click();
  await expect(page).toHaveURL(/e2eretry3$/);
  expect(await page.evaluate(() => (window as unknown as { sent: string[] }).sent)).toEqual(["first", "second", "first"]);

  // The form opened anew shows what was sent from it.
  await page.getByRole("banner").getByRole("link", { name: "Make a drink", exact: true }).click();
  await expect(page.locator("#notes")).toHaveValue("second");
  await page.evaluate(() => window.dispatchEvent(new Event("refuse")));
  await expect(page.getByRole("alert").filter({ hasText: "Too many orders" })).toBeVisible();
  await expect(page.locator("#notes")).toHaveValue("second");
});

test("an order waiting for its answer is sent once, and keeps the drink it was made after", async ({ page }) => {
  await page.addInitScript(() => {
    const send = window.fetch;
    const sent: object[] = [];
    Object.assign(window, { sent });
    window.fetch = (input, init) => {
      if (String(input) !== "/api/drinks") return send(input, init);
      sent.push(JSON.parse(String(init!.body)));
      return new Promise((resolve) => window.addEventListener("refuse", () => resolve(Response.json({ ok: false, error: { code: "RATE_LIMITED" } }, { status: 429 }))));
    };
  });
  const sent = () => page.evaluate(() => (window as unknown as { sent: { remixFromSlug?: string }[] }).sent.map((order) => order.remixFromSlug));
  await page.goto("/en/questions?remix=boulevardier");
  await page.getByRole("button", { name: "Order", exact: true }).click();
  await page.getByRole("banner").getByRole("link", { name: "Menu", exact: true }).click();
  await expect(page).toHaveURL(/gallery/);
  await page.getByRole("banner").getByRole("link", { name: "Make a drink", exact: true }).click();
  await expect(page).toHaveURL(/questions$/);
  await expect(page.getByRole("button", { name: "Order", exact: true })).toHaveAttribute("aria-busy", "true");
  expect(await sent()).toEqual(["boulevardier"]);
  await page.evaluate(() => window.dispatchEvent(new Event("refuse")));
  await expect(page.getByRole("alert").filter({ hasText: "Too many orders" })).toBeVisible();
  await page.getByRole("button", { name: "Order", exact: true }).click();
  await expect.poll(sent).toEqual(["boulevardier", "boulevardier"]);
});

test("My Bar shows a drink once when it comes back another way, and leaves the focus where it went", async ({ page }) => {
  const drinks = ["one", "two"].map((id) => ({ id, editToken: `token-${id}`, name: { cn: id, en: id }, createdAt: new Date().toISOString() }));
  await page.addInitScript((saved) => localStorage.setItem("moodshaker:drinks", JSON.stringify(saved)), drinks);
  await page.route("**/api/drinks/one", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.fulfill({ json: { ok: true, data: null } });
  });
  await page.goto("/en/cocktail/boulevardier");
  await page.getByRole("main").getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: /^My bar/i }).click();
  const dialog = page.getByRole("dialog");
  const before = await page.evaluate(() => localStorage.getItem("moodshaker:favorites")!);
  await dialog.locator("li button").first().click();
  await expect(dialog.getByRole("button", { name: /^Undo|back/i }).first()).toBeVisible();
  await page.evaluate((raw) => {
    localStorage.setItem("moodshaker:favorites", raw);
    window.dispatchEvent(new StorageEvent("storage", { key: "moodshaker:favorites" }));
  }, before);
  await expect(dialog.locator('a[href="/en/cocktail/boulevardier"]')).toHaveCount(1);
  await expect(dialog.locator(".line-through")).toHaveCount(0);

  await page.getByRole("tab", { name: /Poured/ }).click();
  const bin = (id: string) => dialog.locator("li", { has: page.locator(`a[href="/en/drink/${id}"]`) }).getByRole("button").first();
  await bin("one").click();
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await bin("two").focus();
  await expect(bin("one")).toHaveCount(0);
  await expect(bin("two")).toBeFocused();
});

test("two timers that ran out go together, and the sound stays off for the visit", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.goto("/en/cocktail/ginger-spark");
  await page.getByRole("button", { name: "Step by step" }).click();
  await page.locator("dialog[open]").getByRole("button", { name: /^Timer sound/ }).click();
  await page.keyboard.press("Escape");
  const timers = page.locator("[id^=timer-]");
  await expect(timers).toHaveCount(2);
  await timers.last().scrollIntoViewIfNeeded();
  for (const index of [0, 1]) await timers.nth(index).getByRole("button").first().click();
  await page.clock.runFor(120_000);
  await expect(page.getByRole("button", { name: "Restart timer" })).toHaveCount(2);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.setViewportSize({ width: 1280, height: 500 });
  await page.clock.runFor(500);
  await expect(page.getByRole("button", { name: "Restart timer" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Step \d/ })).toHaveCount(0);

  await page.getByRole("banner").getByRole("link", { name: "Menu", exact: true }).click();
  await expect(page).toHaveURL(/gallery/);
  await page.goBack();
  await page.getByRole("button", { name: "Step by step" }).click();
  await expect(page.locator("dialog[open]").getByRole("button", { name: /^Timer sound/ })).toHaveAttribute("aria-pressed", "false");
});

test("switching the language keeps the recipe as it was set, and a reload does not", async ({ page }) => {
  await page.goto("/en/cocktail/boulevardier");
  await page.getByRole("radio", { name: "×4" }).check({ force: true });
  await page.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: /^Time / }).first().click();
  await page.getByRole("navigation").getByRole("link", { name: /中文/ }).click();
  await expect(page).toHaveURL(/\/cn\/cocktail\/boulevardier$/);
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  await expect(page.locator("[id^=timer-]").first()).toContainText(/0:\d\d/);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("checkbox").first()).not.toBeChecked();
});

test("a timer out of sight shows in the corner and leads back to its step", async ({ page }) => {
  await page.goto("/en/cocktail/boulevardier");
  await page.getByRole("button", { name: /^Time / }).first().click();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  const corner = page.getByRole("button", { name: /^Step 2 0:\d\d$/ });
  await expect(corner).toBeVisible();
  await corner.click();
  await expect(corner).toHaveCount(0);
  await expect(page.locator("#timer-1 button").first()).toBeFocused();
});

test("the search stays closed under guided mixing, and the arrows move a step too tall for the screen", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 320 });
  await page.goto("/en/cocktail/boulevardier");
  await page.getByRole("button", { name: "Step by step" }).click();
  const guide = page.locator("dialog[open]");
  await expect(guide).toBeVisible();
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("combobox")).toHaveCount(0);
  await page.keyboard.press("PageDown");
  await expect.poll(() => guide.locator("[aria-live]").evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(guide).toHaveCount(0);
});
