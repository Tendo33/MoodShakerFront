# Changelog

All notable changes to MoodShaker are documented in this file.

## [3.6.0] - 2026-12-12

### Changed
- **Modularized Questionnaire architecture**: split the 1,252-line `components/Questionnaire.tsx` monolith into cohesive modules under `components/questionnaire/` (`draft.ts`, `TastingBrief.tsx`, `Controls.tsx`, `ShakingStage.tsx`) with dedicated unit tests (`tests/lib/questionnaire-draft.test.ts`).

### Added
- **Ingredient-aware Pantry assessment**: added `assessRecipePantry` in `lib/bar-store.ts` distinguishing common bar staples from specialty spirits/modifiers (`ready` / `almost` / `missing` status) with full unit coverage.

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
