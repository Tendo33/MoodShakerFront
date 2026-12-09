# Design

MoodShaker is **COSMOS BAR** — an optical white cocktail curation universe powered by **coss ui** (`@base-ui/react` + Tailwind CSS v4, MIT), **Lucide**, **Motion**, and **NumberFlow**.
Every browseable page floats on pure daylight white (`#ffffff`) and ink (`#0b0b0d`), giving real cocktail photography and liquid refraction complete visual sovereignty. Nocturnal `#0b0b0d` darkroom chapters are reserved exclusively for the two ritual moments: the shaking bar counter and full-screen guided mixing.

## Five-Point Design Direction

- **Thesis**: Present AI-crafted and curated cocktails as luminous optical specimens floating in pure white space—rejecting warm-paper serif nostalgia (`#f6f4f0` + serif blocks) and boxed SaaS templates.
- **Visual System**: Pure optical white `#ffffff`, soft studio surface `#f5f5f7`, ink `#0b0b0d`, secondary graphite `#5c5c63`, and six calibrated ultra-light optical paper tints (`L 0.964–0.974`) plus six 6px chromatic mood dots (`<2%` screen area). Unified neo-grotesque typography (`Inter` + `Noto Sans SC`) paired with tabular `JetBrains Mono` for specimen numbers and recipe measures. Disciplined radius family (`10px` masonry specimens, `18px` cards & triptychs, `24px` stages, `999px` pills).
- **Visitor Path**: On Home, scan the 3-depth floating cocktail cosmos, switch moods in the floating Composer pill to watch the H1 fanned cocktail cluster and tonight's preview respond live, and launch straight into either the 4-step Questionnaire or the Explore Menu.
- **Hero Skeleton**: Centered Spatial Floating Cosmos (desktop 12-specimen 3-depth orbit bleeding softly off viewport edges; mobile 4-corner curated constellation with zero overlap) framing a centered display H1 with an inline 2-card fanned cocktail cluster and a floating Mood Composer Bar.
- **Signature Interaction**: Built on `coss ui` (`@base-ui/react`) primitives—global Command/Search Dialog (`/` or `⌘K`) with 6-dot Mood Wheel blind-pick, Cosmos 3-panel Mood & Theme Triptychs, natural-silhouette staggered masonry wall, mechanical `@number-flow/react` recipe scaling (`1×/2×/4×` & `ml/oz`) and live timers, animated Base UI Checkboxes, Sheet drawers, Tooltips, and stacked Toast notifications.

## Tokens (`app/globals.css`)

| Token | Value | Use |
| --- | --- | --- |
| `canvas` / `background` | `#ffffff` | pure optical daylight backdrop |
| `surface` / `secondary` | `#f5f5f7` | neutral pills, segmented tracks, pantry board |
| `desk` / `accent` | `#ededf0` | hover states for soft pills and subtle tracks |
| `ink` / `primary` | `#0b0b0d` | primary ink, primary pill fills, active rings |
| `note` / `muted-foreground` | `#5c5c63` | secondary copy and quiet metadata |
| `night` | `#0b0b0d` | nocturnal darkroom chapters (shaking, guided mix, method lead) |
| `night-surface` | `#151518` | elevated dark studio surface inside nocturnal bands |
| `ivory` | `#f5f5f7` | crisp light ink on darkroom surfaces |
| `destructive` | `#d92d20` | remove / error actions |
| `success` | `#2ea072` | completion / pantry-ready / active progress rail |
| mood optical papers | `lib/moods.ts`, mirrored in `@theme inline` | six ultra-light optical paper tints (`L 0.964–0.974`) |
| mood dots | `MOOD_DOTS` in `lib/moods.ts` | six 6px chromatic constellation markers |

## Component Library Stack

- **Behavior & Styled Primitives**: `coss ui` (`cosscom/ui`, MIT, copied into `components/ui/`) built on `@base-ui/react` (`Button`, `Badge`, `Checkbox`, `Dialog`, `Sheet`, `Tabs`, `SegmentedControl`, `Tooltip`, `Kbd`, `Input`, `Separator`, `Progress`, `Toast`, `ScrollArea`, `Spinner`).
- **Icons**: `lucide-react` uniform `1.75` stroke icons + custom 6-dot constellation `BrandMark`.
- **Rolling Measures**: `@number-flow/react` (MIT) for live `1× / 2× / 4×` and `ml / oz` ingredient amounts and countdown readouts.
- **Motion**: Synchronized 8-step clock (`--dur-*` in `app/globals.css`, `DUR` in `lib/motion.ts`), `SPRING_TACTILE` & `SPRING_SETTLE`, `@property --plinth-mood`, and `prefers-reduced-motion` support (verified by `tests/lib/motion.test.ts`).
