# Design

MoodShaker is a **Nocturnal Bar × Warm Travertine Editorial Mixology Studio**.
Deep obsidian lounge moments (`#0e0d0b`) — the sticky bar header, the full-bleed hero tasting
stage, the full-screen guided mix mode, the blind-pick surprise reveal, the waiting studio, and
the footer — alternate with serene warm travertine limestone (`#f5f2eb`) editorial spreads built
on hairline rules, generous whitespace, and **zero nested card soup**.

## Tokens (`app/globals.css`)

| Token | Value | Use |
| --- | --- | --- |
| `canvas` / `bone` | `#f5f2eb` | warm travertine limestone page canvas |
| `surface` | `#ece7dc` | matte limestone tracks, segmented switches, subtle recessed fills |
| `elevated` | `#faf8f4` | focused overlays, drawers, dialogs, floating light pills |
| `ink` | `#161412` | deep charcoal-espresso primary ink and primary light-canvas pill actions |
| `note` | `#5c574f` | warm stone metadata and editorial secondary copy |
| `brand` | `#b56338` | burnished copper focus ring and sparing interactive accent |
| `night` | `#0e0d0b` | nocturnal bar header, hero stage, guided mix mode, waiting studio, footer |
| `ivory` | `#f5f1e8` | warm ivory ink and primary dark-stage CTA pill on obsidian surfaces |
| mood inks | `lib/moods.ts`, mirrored in `@theme` | six botanical/mineral spot inks on one OKLCH lightness plane |

The six mood inks are calibrated in OKLCH (`L 0.78–0.85`, `C 0.025–0.088`): celadon
eucalyptus (`unwind`), champagne amber (`celebrate`), twilight slate (`blue`), velvet blush
(`romantic`), yuzu botanical (`spark`), and smoked oak (`reflect`). `tests/lib/moods.test.ts`
fails if `lib/moods.ts` and `app/globals.css` drift.

Drink photographs are studio stills on seamless white (`whitenBackground` in
`lib/image-levels.ts`). Both `.alcove-arch` (back-lit arched museum niche on obsidian stages)
and `.studio-plinth` (borderless luminous gallery alcove on travertine) keep a pure white center
(`#ffffff`) radiating softly into `--plinth-mood` at the rim so `mix-blend-mode: multiply`
drops the white backdrop seamlessly while letting glass highlights and liquid colours glow.
Stage stills and question art keep native alpha channels (`mix-blend-mode: normal`).

## Type

Three disciplined editorial voices loaded in `app/layout.tsx`:

- **Editorial Display Serif** (`--font-display` & `--font-editorial`, `.flourish`):
  `Cormorant Garamond` (400/500/600 normal + italic) paired with refined medium-weight
  `Noto Serif SC` (400/500/600, `preload: false`). Used for hero headlines, cocktail titles,
  section headings, and italic Latin alternate names (CJK alternate names stay upright).
- **Modern UI Sans** (`--font-sans`): `Plus Jakarta Sans` (400–700) paired with `Noto Sans SC`
  (400–700, `preload: false`) for body prose, tasting notes, filters, and buttons.
- **Technical Mono** (`--font-mono`): `JetBrains Mono` (400/500) for tabular volumes, step
  indices, slip numbers, keyboard hints, and countdown timers.

`font-synthesis-weight: none` prevents faux bold. Chinese prose runs looser (`line-height: 1.72`)
with neutral tracking (`0`). `.caption` stays strictly below the `.text-section` floor, and
`.wordmark` caps at `5.5rem` (verified by `tests/lib/type-scale.test.ts`).

## Geometry & Surfaces

- **Arched Museum Alcoves (`.alcove-arch` / `.alcove-arch-light`)**: Signature arched framing
  (`border-radius: 260px 260px 28px 28px` / `220px 220px 26px 26px`) for hero cocktails,
  detail sheets, blind-pick reveals, share cards, and empty-state shakers. Badges center at the
  crown of the arch; corner actions rest cleanly in the unclipped lower-right corner.
- **Gallery Alcoves (`.studio-plinth`)**: Borderless `rounded-[22px]` luminous 4:5 frames on
  the travertine canvas with hairline-ruled captions beneath — no white card boxes around them.
- **Obsidian Atmosphere & Studio Tiles (`.obsidian-grain` / `.studio-tile`)**: Subtle inline-SVG
  matte plaster micro-grain gives nocturnal surfaces physical depth at zero network cost, while
  `.studio-tile` imparts soft radial alabaster-to-limestone lighting to illustrated questionnaire
  and pantry tiles.
- **Nocturnal Floating Dock (`.studio-dock-dark`)**: Translucent obsidian pill dock floating
  over the hero alcove with Favorite, Prev/Next, and Pause/Play controls.
- **Editorial Hairlines (`.editorial-rule`)**: 1px `ink/11` horizontal rules organize specs,
  filter axes, ingredients, steps, and tasting briefs without nested boxes.

## Key Product & UX Surfaces

- **Obsidian Bar Header & Private Bar Drawer (`SiteChrome.tsx`, `MyBarDrawer.tsx`, `lib/bar-store.ts`)**:
  Sticky obsidian header that fits cleanly down to `320px` with zero horizontal overflow. Hosts
  the right-gliding **My Bar** drawer (`.bar-drawer`) with live personal cellar stats in the
  obsidian header and three persisted tabs (`localStorage` via `useSyncExternalStore`):
  **Saved Favorites** (with personal tasting-note previews and made-count badges), **Poured
  Private Cellar** (with integrated backup export/import), and a visual **7-Bottle Home Pantry**
  that syncs directly with the Menu Gallery (`?mybar=1`) and Questionnaire Step 3.
- **Nocturnal Hero & Home Editorial (`MoodPlinth.tsx`, `HomeMenuGrid.tsx`, `SurpriseModal.tsx`)**:
  Full-bleed obsidian lounge hero (`.obsidian-grain`) with a live-mood editorial eyebrow,
  ambient room glow, back-lit arched alcove, floating dark dock, interactive **Surprise Me**
  blind-pick modal, and a Swiss-editorial hairline craft strip with live menu count. Below on
  warm travertine: a 3-step editorial craft strip, a mood-filterable Pantry-aware menu preview
  (`role="tablist"`, quiet hover-revealed desktop bookmark hearts), hairline recent pours
  (`RecentDrinks`), and an obsidian arched closing spotlight.
- **Menu Gallery (`app/[lang]/gallery/page.tsx`, `GalleryGrid.tsx`)**: Whisper-quiet 2×2
  hairline filter index preserving server-side URL parameters and accessible `<nav>` semantics,
  removable active filter chips, `/` keyboard-shortcut search, **"In my bar" (`?mybar=1`)**
  pantry matching with `"Can make now"` badges, strength sorting, Surprise Me trigger, and
  one-tap Favorite toggles on every 4:5 alcove.
- **Cocktail Sheet, Make Workbench, Full-Screen Guided Mix Mode & Personal Bar Diary
  (`DrinkSheet.tsx`, `MakeWorkbench.tsx`, `IngredientChecklist.tsx`, `MethodSteps.tsx`,
  `GuidedMixMode.tsx`)**: Arched hero alcove + hairline 4-column spec bar (with clickable
  spirit and flavour links) + vertical-accent pairing note. `MakeWorkbench` lifts **Servings
  (`1× / 2× / 4×`)** and **Volume Units (`As written / oz / tbsp`)** so the open-air
  ingredients ledger and **Full-Screen Guided Mix Mode** stay continuously synchronized,
  paired with Screen Wake Lock, one-click Copy Scaled List, inline step countdown timers, and
  a local-only **Personal Bar Diary** (`Made it` counter + personal tweak note synced with
  `MyBarDrawer` and the Guided Mix completion screen).
- **Guided Mixology Questionnaire (`Questionnaire.tsx`)**: Single-layer choice tiles on warm
  travertine, hairline sticky Tasting Brief sidebar with clickable jump-back, Step 3 one-click
  **"Load from my pantry"** sync, Step 4 flavour quick-chips, `1–6` keyboard shortcuts, and a
  nocturnal obsidian wait stage (`Shaking`).
- **Share Card (`lib/share-card.ts`)**: 1080×1350 nocturnal obsidian canvas export featuring
  an arched back-lit cocktail alcove, hairline ingredient ledger, and bilingual serif lockup.

## Motion

One synchronized clock (`--dur-*` in `app/globals.css`, `DUR` in `lib/motion.ts`), guarded by
`tests/lib/motion.test.ts`:
- `press` 100ms, `exit` 140ms, `feedback` 200ms, `turn` 380ms, `enter` 560ms, `field` 600ms,
  `develop` 700ms, `ambient` 1600ms.
- Drawn SVG checks (`Questionnaire`, `IngredientChecklist`, `DrinkClient`) stay on the
  `feedback` clock.
- `prefers-reduced-motion` stops looping/drift and displays `[data-motion]` elements immediately.
