# Design

MoodShaker is an **Apple-grade Studio Mixology Gallery & Interactive Configurator**.
Every surface follows Apple.com's pure light-studio architectural system: crisp pure white (`#ffffff`)
and cool gallery gray (`#f5f5f7`) alternate cleanly across full-width chapters, punctuated sparingly
by pure obsidian (`#000000`) "Pro" showcase moments (the shaking studio, full-screen guided mix mode,
and closing feature banner). Seamless studio cocktail photography floats inside clean rounded studio
bays with zero arched tombstones, zero faux-paper noise, zero serif clichés, and zero nested card soup.

## Five-Point Design Direction

- **Thesis**: Treat every AI-crafted cocktail like an industrial-design studio object—pure light,
  crystal-sharp product photography, and frictionless home-bar utility—explicitly rejecting the
  "beige travertine + italic serif + copper + arched doorway + monospace receipt" AI cliché.
- **Visual System**: Pure `#ffffff` canvas + `#f5f5f7` studio bays + `#1d1d1f` carbon ink + `#6e6e73`
  secondary neutral + `#0071e3` optical Apple Blue for primary actions and active selections; SF Pro /
  Inter + PingFang SC / Noto Sans SC semibold tight-tracked display typography across every heading.
- **Visitor Path**: On the first screen, pick tonight's mood on a tactile segmented dock, watch the
  centerpiece studio cocktail transition cleanly, and launch straight into either a 4-step guided
  configurator or the full searchable menu.
- **Hero Skeleton**: Apple Flagship Launch Architecture—a crisp 44–48px translucent global nav,
  followed by an iconic Visual 6-Mood Chapter Strip with live miniature cocktail photography, and a
  monumental pure-white `rounded-[34px]` showcase canvas on `#f5f5f7` where the featured 1024px
  cocktail stands at full studio luminance above bottom-left display typography and bottom-right
  dual `#0071e3` pill CTAs.
- **Signature Interaction**: Synchronized visual mood-strip switching on Home, two-tone Apple Store
  editorial headers, pure `#ffffff` elevated studio cards on `#f5f5f7` with physical contact shadows
  and full-resolution photo lightbox, live-preview configurator with two-way Home Pantry sync, and
  synchronized Make Mode + full-screen obsidian Guided Mix Mode.

## Tokens (`app/globals.css`)

| Token | Value | Use |
| --- | --- | --- |
| `canvas` / `surface` | `#f5f5f7` | serene Apple Store gallery page backdrop |
| `bone` / `elevated` | `#ffffff` | pure white studio cards, product bays, workbench surfaces, overlays |
| `ink` | `#1d1d1f` | Apple carbon primary ink, active segmented tabs, strong headlines |
| `note` | `#6e6e73` | neutral studio secondary copy and metadata (WCAG AA compliant) |
| `brand` | `#0071e3` | Apple Blue primary CTA fill, selection ring, and focus outline |
| `brand-hover` | `#0077ed` | hover state for primary Apple Blue buttons |
| `link` | `#0066cc` | inline interactive text links (`See the recipe ›`) |
| `night` | `#000000` | pure obsidian "Pro" showcase bands, shaking wait studio, guided mix mode |
| `night-surface` | `#161617` | elevated dark surface inside obsidian showcase containers |
| `ivory` | `#f5f5f7` | high-contrast light ink on pure obsidian surfaces |
| mood inks | `lib/moods.ts`, mirrored in `@theme` | six calibrated studio finish tints on one OKLCH lightness plane |

The six mood tints sit on one OKLCH lightness plane (`L 0.79–0.84`, `C 0.012–0.086`): Alpine Sage
(`unwind`), Starlight Gold (`celebrate`), Sierra Mist Blue (`blue`), Rose Quartz (`romantic`),
Citrus Leaf (`spark`), and Natural Titanium (`reflect`). `tests/lib/moods.test.ts` fails if
`lib/moods.ts` and `app/globals.css` drift.

Drink photographs are studio stills on seamless white (`whitenBackground` in `lib/image-levels.ts`).
`.studio-plinth` uses a clean Apple `#f5f5f7` studio bay with a whisper-subtle radial tint (`8–14%`
`--plinth-mood` bloom) around a pure white center so `mix-blend-mode: multiply` drops the white
backdrop seamlessly while glass reflections and liquid hues glow cleanly. Stage stills (`shaker.webp`,
`ingredients.webp`) and question art keep native alpha channels (`mix-blend-mode: normal`).

## Type

One unified neo-grotesque Apple typographic system loaded in `app/layout.tsx`:

- **Display & UI Sans** (`--font-sans`, `--font-display`): System Apple SF Pro / PingFang SC paired
  with `Inter` (400/500/600/700) and `Noto Sans SC` (400/500/600/700, `preload: false`) for cross-OS
  parity. Display titles use weight `600` (Semibold) with tight optical tracking (`-0.028em` EN,
  `-0.015em` CN) and zero decorative italic serifs.
- **Tabular Figures** (`--font-mono`, `.num`): Clean `tabular-nums` sans (with SF Mono / `JetBrains
  Mono` fallback only where strict monospaced counters/timers are needed).

`font-synthesis-weight: none` prevents faux bold. Chinese prose runs comfortably (`line-height: 1.7`)
with neutral tracking (`0`). `.caption` stays strictly below `.text-section`, and `.wordmark` caps
at `5.5rem` (verified by `tests/lib/type-scale.test.ts`).

## Geometry, Icons & Surfaces

- **Uniform Studio Bays (`.studio-plinth`)**: Clean `rounded-[24px]` (gallery cards) and
  `rounded-[28px]` (hero / detail / feature tiles) Apple `#f5f5f7` containers with zero borders and
  subtle glass scale on hover. No arched doorways.
- **Frosted Apple Global Nav**: `48px` sticky translucent white bar (`bg-white/80 backdrop-blur-xl
  backdrop-saturate-180`) with a hairline bottom border revealed on scroll.
- **Precision Iconography (`components/BrandMark.tsx` + uniform `1.65` stroke Lucide icons)**:
  Bespoke geometric coupe-and-shaker monogram in the header; crisp monochrome `16px/20px` UI icons
  with consistent stroke weight; zero decorative sparkle icons on text chips.
- **Apple Segmented Controls**: `#e8e8ed` pill tracks with solid `#1d1d1f` (light canvas) or `#ffffff`
  (dark/nested) active pills for mood selection, menu sorting, serving scaling, unit switching, and
  My Bar tabs.
- **Hairline Dividers**: `rgba(0, 0, 0, 0.08)` (`#d2d2d7` equivalent) dividers organize specs,
  ingredients, steps, and footer columns without card-inside-card boxing.

## Motion

One synchronized clock (`--dur-*` in `app/globals.css`, `DUR` in `lib/motion.ts`), guarded by
`tests/lib/motion.test.ts`:
- `press` 100ms, `exit` 140ms, `feedback` 200ms, `turn` 380ms, `enter` 560ms, `field` 600ms,
  `develop` 700ms, `ambient` 1600ms.
- Drawn SVG checks (`Questionnaire`, `IngredientChecklist`, `DrinkClient`) stay on the
  `feedback` clock.
- `prefers-reduced-motion` stops looping/drift and displays `[data-motion]` elements immediately.
