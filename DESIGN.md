# Design

MoodShaker is a **Contemporary Cocktail Gallery & Tasting Monograph**.
Every page follows an architectural museum color-field system: warm gallery limestone (`#f6f4f0`)
and chalk elevated sheets (`#fbfaf7`) organized by razor-thin `1px` obsidian hairlines (`rgba(18, 18, 17, 0.12)`),
punctuated by full-bleed calibrated mineral mood pigment walls where studio cocktail photography melts
seamlessly into pigment (`mix-blend-mode: multiply`), and anchored by pure nocturnal obsidian (`#0d0d0c`)
chapters for the shaking bar counter and full-screen guided mixing.

## Five-Point Design Direction

- **Thesis**: Present every AI-crafted cocktail as a gallery plate inside a living mineral color field—rejecting
  both consumer-electronics Apple-blue SaaS pill templates (`#f5f5f7` + `#0071e3` + `rounded-[34px]` cards)
  and clichéd vintage speakeasy nostalgia (italic serif + copper + arched doorways + faux paper noise).
- **Visual System**: Warm limestone `#f6f4f0`, chalk `#fbfaf7`, obsidian ink `#121211`, warm graphite `#5c5a55`,
  and six single-plane mineral gallery pigments; upright optical editorial serif (`Newsreader` + `Noto Serif SC`)
  for display titles and cocktail names, crisp neo-grotesque (`Inter` + `Noto Sans SC`) for prose and controls,
  and tabular `JetBrains Mono` strictly for catalog indices and recipe measures; `0–2px` sharp architectural
  geometry and `1px` hairlines instead of nested rounded cards and drop-shadow soup.
- **Visitor Path**: On the first screen, read the mood statement alongside a full-bleed pigment wall holding
  tonight's cocktail at gallery scale, switch across the six architectural mood swatches to watch pigment and
  glass transform live, and launch straight into either the 4-step bar order atelier or the curated menu.
- **Hero Skeleton**: Full-Bleed Architectural Split (`5/7` desktop grid separated by a `1px` vertical rule)—left
  column holds the upright editorial headline, 2×3 architectural mood matrix, and single obsidian primary CTA +
  underlined blind-pick link; right column is a full-bleed living mood pigment wall framing the studio cocktail
  above a hairline tasting footer.
- **Signature Interaction**: Live architectural pigment-wall crossfade on Home, hairline multi-axis catalog index
  with `/` search and Home Pantry filtering on The Menu, sticky unframed specimen plate + hairline recipe ledger
  with synced Make Mode scaling and obsidian Full-Screen Guided Mix Mode on Detail, and a live Tasting Order Slip
  accompanying the 4-step Questionnaire.

## Tokens (`app/globals.css`)

| Token | Value | Use |
| --- | --- | --- |
| `canvas` | `#f6f4f0` | warm architectural gallery limestone backdrop |
| `bone` / `elevated` | `#fbfaf7` | chalk elevated sheets, tasting slips, modals, drawers |
| `surface` / `desk` | `#edeae3` | recessed mineral stone for subtle tracks and hover washes |
| `ink` | `#121211` | deep obsidian primary ink and authoritative primary CTA fill |
| `note` | `#5c5a55` | warm graphite secondary copy and metadata (WCAG AA > 6:1 on canvas) |
| `brand` | `#121211` | obsidian primary actions, active structural states, and focus rings |
| `brand-hover` | `#292826` | hover state for obsidian primary buttons |
| `link` | `#121211` | crisp underlined inline links with offset architectural rules |
| `night` | `#0d0d0c` | nocturnal obsidian showcase band, shaking studio, guided mix mode |
| `night-surface` | `#181816` | elevated dark studio surface inside obsidian bands |
| `ivory` | `#f4f1ea` | warm high-contrast ink on obsidian surfaces |
| `destructive` | `#b42318` | muted garnet error/remove semantic accent |
| `success` | `#1f5c3a` | botanical pine completion/pantry-ready semantic accent |
| mood pigments | `lib/moods.ts`, mirrored in `@theme` | six calibrated mineral gallery pigments on one OKLCH lightness plane |

The six mineral pigments sit on one OKLCH lightness plane (`L 0.818–0.862`, `C 0.014–0.078`): Celadon Mist
(`unwind`), Champagne Ochre (`celebrate`), Slate Rain (`blue`), Crushed Rose Clay (`romantic`), Yuzu Lime
(`spark`), and Warm Travertine Slate (`reflect`). `tests/lib/moods.test.ts` fails if `lib/moods.ts` and
`app/globals.css` drift.

Drink photographs are shot on seamless white (`whitenBackground` in `lib/image-levels.ts`). `.studio-plinth`
renders a full calibrated mineral pigment field (`--plinth-mood`) with a subtle optical center bloom so
`mix-blend-mode: multiply` drops white backdrops cleanly while crystal highlights and liquid pigments hold
their luminance. Stage stills (`shaker.webp`, `ingredients.webp`) and question art keep native alpha channels
(`mix-blend-mode: normal`).

## Type

Three clearly separated typographic voices loaded in `app/layout.tsx`:

- **Display & Cocktail Serif** (`--font-display`): Upright `Newsreader` (400/500) paired with `Noto Serif SC`
  (400/500/600, `preload: false`) for page titles, section headings, and cocktail names. Never faux-bolded,
  never decorative italic.
- **UI & Prose Sans** (`--font-sans`): `Inter` (400/500/600) paired with `PingFang SC` / `Noto Sans SC`
  (400/500/600, `preload: false`) for body prose, navigation, labels, and controls.
- **Catalog & Tabular Mono** (`--font-mono`, `.num`): `JetBrains Mono` (400/500) strictly for index counters,
  step numbers, and recipe metadata; `tabular-nums` on every numeric readout.

`font-synthesis-weight: none` prevents synthetic bold. Chinese prose runs at `line-height: 1.72` with neutral
tracking (`0`). `.caption` stays strictly below `.text-section`, and `.wordmark` caps at `5.5rem` (verified
by `tests/lib/type-scale.test.ts`).

## Geometry, Icons & Surfaces

- **Sharp Architectural Bays (`.studio-plinth`)**: `rounded-[2px]` full-pigment gallery plates with zero outer
  card boxing and zero drop-shadow soup. Hover elevates the glass subtly inside its calm pigment field.
- **Hairline Global Nav**: `56px` sticky translucent limestone header (`bg-canvas/92 backdrop-blur-md`) with a
  single `1px` bottom rule.
- **Fine-Stroke Iconography (`components/BrandMark.tsx` + uniform `1.5` stroke Lucide icons)**: Minimal geometric
  coupe monogram paired with crisp `14–16px` UI icons; directional arrows (`→`, `‹`, `›`) carry navigational weight.
- **Architectural Controls**: Sharp `rounded-[2px]` buttons, hairline-divided filter rows, underline-indicated
  tabs, and flat mineral stone tracks—zero electric blue pills or nested bubble cards.

## Motion

One synchronized clock (`--dur-*` in `app/globals.css`, `DUR` in `lib/motion.ts`), guarded by
`tests/lib/motion.test.ts`:
- `press` 100ms, `exit` 140ms, `feedback` 200ms, `turn` 380ms, `enter` 560ms, `field` 600ms,
  `develop` 700ms, `ambient` 1600ms.
- Two critically-damped shared springs (`SPRING_TACTILE` for tight active indicators/tabs/hearts,
  `SPRING_SETTLE` for spatial layout glides and active mood/step markers) plus directional helpers
  (`iconSwap`, `numberTick`, `panelSwitch`) keep every state change interruptible and causal.
- `@property --plinth-mood` lets `.studio-plinth` radial pigment walls interpolate smoothly on the
  `field` clock; `::view-transition-group(*)` shares the `turn` curve for route transitions.
- Drawn SVG checks (`Questionnaire`, `IngredientChecklist`, `MethodSteps`, `GuidedMixMode`, `DrinkClient`)
  stay on the `feedback` clock.
- Scroll reveals use `amount: "some"` so content never stalls invisible; `prefers-reduced-motion` stops looping,
  flattens view transitions, and displays `[data-motion]` elements immediately.
