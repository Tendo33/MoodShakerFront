# Changelog

All notable changes to MoodShaker are documented in this file.

## [Unreleased]

### Added
- A photograph in progress is kept in the database (`photos`, one additive migration): after a restart the next process finishes it, and the page goes on waiting for it. The image route answers within 25 seconds and can be asked again with `watch: true` at no cost.
- **Undo** after removing a saved drink, clearing the shelf, resetting the order or logging a drink as made, right where it was done.
- A search that finds nothing still offers the ways into the menu.
- `/[lang]/specimens`, in development only: every element in every state. `tests/lib/style-tokens.test.ts` fails on colours, letter sizes and pixel spacing written outside `globals.css`.

### Changed
- When the image provider answers 429, fewer pictures are asked for at once and the rest wait their turn, up to five minutes. Before, they failed after two retries. A single refusal while few are running changes nothing, and the limit comes back once the refusals stop.
- At most three photographs are processed in memory at a time, and cutting one out takes about half the time.
- The home page's Chinese headings come from one 15 KB font; the full Chinese fonts load after the page works. Glasses are sent as AVIF, and a large glass is fetched once and reused from page to page.
- The home page no longer writes "Pictured:" before the drink, the order form no longer explains that the usual answers are picked, and a photograph being made says only "Taking the photo".
- The menu opens without an empty outline first (`gallery/loading.tsx` is gone), and its place in the header is underlined from the press; other links to it dim while it is on its way.
- Pages load 14 to 27 KB less script: the animation library comes only where something moves, and the browser gets the small build of zod.
- The container starts Node with a 4 MB young heap, which keeps some 80 MB less memory after a visit to every page.
- A new photograph takes the drawn glass's place only once it can be painted.
- Every control answers the pointer, the finger and the keyboard the same way, and keeps its size and the focus while it loads.
- One scale of type, one icon line, one kind of list row and one kind of recipe step, where there were several.
- Copy buttons say "Copied" on themselves; toasts that repeated the screen are gone.
- The menu's filters show at once, add up when pressed in a row, and keep the page, the search and the order where they were.
- The menu keeps its search, order and "I can make" in the address: coming back from a drink finds them again, and so does "Back to the menu".
- In guided mixing a timer keeps running while another step is shown and after leaving, the step is remembered, Escape closes the ingredients before the mixing, and the page behind stays still.
- Leaving the order page while it is being sent no longer pulls you back to it. Coming back finds the same order still on its way, and it is never sent twice.
- "Poured by you" in Chinese is now 点过的 (was 调过的), and the English screen button says "Keep awake".
- Servings, units, ticks and timers on a recipe stay for the visit, and the recipe and the guided mix share one set of timers. Reloading clears them, as before. A timer that runs out while another page is open rings only on the recipe; coming back shows it as done.
- "Back to the menu" and the browser's own Back return to the drink you left by, with the keyboard focus on it.
- On very wide screens recipes and orders stop growing before the lines get too long to read across.
- A tasting note is saved as it is typed.
- The gin and tonic cut-out no longer has a notch in its base.
- A drink that fails after you left its page says so, and stays under "Poured by you" to be tried again.
- A search that only the filters leave empty says so and offers the whole menu.
- Switching the language on a recipe keeps its servings, units, ticks and timers.
- A timer whose step is out of sight shows in the corner of the recipe and leads back to the step.
- On a phone "More filters" says how many drinks are left.
- Guided mixing sets large Chinese by the word, shows when a step goes on below the edge, scrolls with the arrow and page keys, and no longer opens the search behind itself.
- The enlarged photograph is larger than the one on the page.
- The search stays where it is while results come and go. A half ounce is written ½, not 1/2.

### Fixed
- "Back to the menu" pressed the moment a drink shows returns the focus to the link it was left by.
- A note with a zero byte or half a character, and a drink id no drink can have, no longer answer 500.
- A photograph finished while the database is away for a few seconds is kept.
- An upload to R2 that hung kept its photograph, and every retry of it, waiting for good. It now times out and is sent again.
- Sending a failed drink again sends that drink's order even while another order waits for an answer, until the page is reloaded; the order form opened again shows the order that is waiting.
- Publishing a drink keeps the servings, ticks and timers it was open with.
- Turning the timer sound off lasts for the visit.
- "Search the whole menu" also turns off "I can make" every time, and keeps what is typed meanwhile.
- A sort order chosen just before opening a drink is there on the way back.
- My Bar no longer lists a drink twice after a backup is read in, and offers Undo only for what the browser could store.
- Names beside the drawn glass no longer overlap.

## [3.9.1] - 2026-12-23

### Fixed
- A note typed right after changing the mood on the order page is no longer lost.

## [3.9.0] - 2026-12-23

### Added
- **The recipe appears as it is written**: model calls stream, and `POST /api/drinks` sends `partial` events over SSE (name, description, glass, ingredients, steps) in the guest's language first. No-alcohol orders are checked line by line before anything is shown, and a repair resets the page.
- **Method checks**: shaken fizz, amounts that do not match the strength, alcohol named in a no-alcohol method, unused ingredients, and fizz added after the last stir are sent back for repair.
- **Cut-outs**: every photograph gets a transparent cut-out beside the original (`pnpm seeds:build cutouts`, `pnpm cutouts:backfill`).

### Changed
- **One mood, one room**: every page redesigned. The order fits one screen with common answers preselected, the waiting page fills a glass from the real ingredients and becomes the recipe in place, and the guided mix shows amounts beside each step.
- `pnpm eval:recipes` pours twelve orders and explains every send-back; `--saved` checks stored recipes without a model.

### Removed
- Question and stage pictures with the scripts that made them.

## [3.8.0] - 2026-12-21

### Added
- **Detached Background Pour Pipeline (#36, #37)**: Decoupled drink generation from the HTTP request lifecycle so a dropped or refreshed client connection no longer loses an in-progress drink, with review follow-up fixes for pour state handling.

### Improved
- **Faster CI & Multi-Arch Docker Builds**: Switched production images to Next.js standalone runtime on native `amd64`/`arm64` runners, parallelized verify/build stages with Next.js caching, and awaited all concurrent lint/typecheck checks cleanly.

## [3.7.0] - 2026-12-14

### Added
- **Unified Content-Negotiated SSE Pour Pipeline (`POST /api/drinks`)**: Streams live server-side stage transitions (`preparing → drafting → validating/repairing → saving`) and keepalive heartbeats over `Accept: text/event-stream` while preserving a single creation endpoint and `editToken` contract, with full end-to-end `AbortSignal` cancellation through upstream LLM calls and DB writes.
- **Single-Source Ingredient Intelligence & Computable `RecipeV2`**: Centralized ingredient taxonomy (`lib/domain/ingredients.ts`) unifying multi-spirit My Bar filtering across server cache and client, strict EN/CN + substitute zero-proof guards (allowing `agave syrup`/`ginger beer`, blocking real beer/spirits), and structured Remix attribution (`remixFromSlug`).
- **Full SQL Search, Composite Strength Cursors & Gallery Load More**: Replaced the 500-row fallback cliff with SQL `ILIKE` filtering, `(strengthRank, publishedAt, id)` composite cursors for `light`/`strong` sorts, accurate SQL `count(*)` totals, lightweight overflow probing, and incremental remote loading in `GalleryGrid`.

### Improved
- **Faster Pour-to-Glass & Hero LCP**: In-memory cross-route drink handoff (`stashPouredDrink`), client + server-side singleflight image generation (`app/api/drinks/[id]/image/route.ts`), publish/withdraw cache sync, and thumbnail lazy loading on Hero `MoodPlinth`.

## [3.6.0] - 2026-12-12

### Changed
- **Modularized Questionnaire architecture**: split the 1,252-line `components/Questionnaire.tsx` monolith into cohesive modules under `components/questionnaire/` (`draft.ts`, `TastingBrief.tsx`, `Controls.tsx`, `ShakingStage.tsx`) with dedicated unit tests (`tests/lib/questionnaire-draft.test.ts`).
- **API & Frontend hardening**: streamed byte-capped JSON body parsing with `X-Request-Id` headers (`lib/http.ts`), redirect-blocked image fetching (`lib/storage.ts`), RFC 9110 weak `ETag` / `304` support on `/api/catalog`, full combobox ARIA + IME composition guards on the command palette, and `visibilitychange` Wake Lock re-acquisition in Guided Mix Mode.

### Added
- **Ingredient-aware Pantry assessment & Detail hints**: added `assessRecipePantry` in `lib/bar-store.ts` distinguishing common bar staples from specialty spirits/modifiers and surfaced secondary modifier hints directly in `PantryStatusBar`.

## [3.5.1] - 2026-12-12

### Changed
- **Frontend code-splitting & route loading UX**:
  - Dynamically load Canvas share-card renderer (`lib/share-card`) on demand inside `ShareCardButton`, and code-split `SurpriseModal` and `GuidedMixMode` via `next/dynamic` to trim initial route JS and hydration work.
  - Added COSMOS BAR gallery alabaster streaming skeleton (`loading.tsx`) for `/[lang]/gallery` (preserving exact HTTP 404 status codes on `/[lang]/cocktail/[slug]`).
- **Test coverage & documentation alignment**:
  - Added unit test suites covering `lib/bar-store.ts`, `lib/timers.ts`, and `lib/seo.ts`.
  - Synced `README.md` / `README_en.md` version badges with `package.json`.

## [3.5.0] - 2026-12-10

### Added
- Remix (`riff on this`) flow carrying published cocktails into the 4-step questionnaire, full-catalog ingredient search, Home Pantry intelligence, cocktail similarity engine, and API hardening.
- COSMOS BAR · Édition Atelier UI overhaul on `coss ui` (`@base-ui/react`), Hero mood spotlight choreography, Method Bento, unified Gallery toolbar, and darkroom Guided Mix Mode.
