# Design

MoodShaker is **COSMOS BAR · Édition Atelier** — a museum-grade cocktail curation gallery powered by **coss ui** (`@base-ui/react` + Tailwind CSS v4, MIT), **Lucide**, **Motion**, and **NumberFlow**.
Every browseable page rests on luminous gallery alabaster (`#fcfbf9`) paired with pure optical white (`#ffffff`) elevated instruments and obsidian ink (`#121210`), giving real cocktail photography and liquid refraction complete visual sovereignty. Nocturnal `#10100f` darkroom chapters are reserved exclusively for the ritual moments: the shaking bar counter, method lead showcase, and full-screen guided mixing.

## Five-Point Design Direction

- **Thesis**: Present AI-crafted and curated cocktails as museum-mounted optical specimens floating in sunlit gallery alabaster—combining sculptural editorial serif voice (`Cormorant Garamond` + `Noto Serif SC`, weight 500) with architectural hairlines, zero pill soup, and tactile `coss ui` precision.
- **Visual System**: Gallery alabaster `#fcfbf9`, pure optical white `#ffffff` for floating composers & elevated cards, warm stone `#f3f1ed`, obsidian ink `#121210`, warm graphite `#62605b`, and six calibrated ultra-light optical paper tints (`L 0.964–0.974`) plus six 6px chromatic mood dots (`<2%` screen area). Sculptural editorial serif display (`Cormorant Garamond` + `Noto Serif SC`) paired with `Inter` + `Noto Sans SC` for UI controls and tabular `JetBrains Mono` for archival indices, timings, and recipe measures.
- **Visitor Path**: On Home, scan the 3-depth museum-matted floating cocktail cosmos, switch moods in the floating Composer pill to watch the H1 fanned cocktail cluster and tonight's preview respond live, and launch straight into either the 4-step Questionnaire or the Explore Menu.
- **Hero Skeleton**: Centered Spatial Floating Cosmos (desktop 12-specimen 3-depth orbit with subtle far-ring depth-of-field and museum-mat white rims; mobile 4-corner curated constellation with zero overlap) framing a centered editorial serif H1 with an inline 2-card fanned cocktail cluster and a floating Mood Composer Bar.
- **Signature Interaction**: Built on `coss ui` (`@base-ui/react`) primitives—live global Cocktail Search & Command Dialog (`/` or `⌘K`) with 40×40 thumbnails, keyboard `↑/↓/↵` nav, and 6-dot Mood Wheel blind-pick; single-line Gallery mood rail with collapsible secondary facets; Architectural Spec Ledger & signed Bartender's Note on detail sheets; bespoke Bar Order Slip in the Questionnaire; mechanical `@number-flow/react` recipe scaling (`1×/2×/4×` & `ml/oz`) and live timers; Sheet drawers, Tooltips, and stacked Toast notifications.

## Tokens (`app/globals.css`)

| Token | Value | Use |
| --- | --- | --- |
| `canvas` / `background` | `#fcfbf9` | sunlit gallery alabaster backdrop |
| `elevated` / `card` | `#ffffff` | floating composers, order slip, atelier cards |
| `surface` / `secondary` | `#f3f1ed` | warm stone pills, segmented tracks, pantry board |
| `desk` / `accent` | `#eae7e1` | hover states for stone tracks and secondary controls |
| `ink` / `primary` | `#121210` | obsidian ink, primary pill fills, active hairlines |
| `note` / `muted-foreground` | `#62605b` | warm graphite secondary copy and quiet metadata |
| `night` | `#10100f` | nocturnal darkroom chapters (shaking, guided mix, method lead) |
| `night-surface` | `#181816` | elevated dark studio surface inside nocturnal bands |
| `ivory` | `#f5f3ef` | crisp light ink on darkroom surfaces |
| `destructive` | `#c9342b` | remove / error actions |
| `success` | `#2b8a62` | completion / pantry-ready / active progress rail |
| mood optical papers | `lib/moods.ts`, mirrored in `@theme inline` | six ultra-light optical paper tints (`L 0.964–0.974`) |
| mood dots | `MOOD_DOTS` in `lib/moods.ts` | six 6px chromatic constellation markers |

## Component Library Stack

- **Behavior & Styled Primitives**: `coss ui` (`cosscom/ui`, MIT, copied into `components/ui/`) built on `@base-ui/react` (`Button`, `Badge`, `Checkbox`, `Dialog`, `Sheet`, `Tabs`, `SegmentedControl`, `Tooltip`, `Kbd`, `Input`, `Separator`, `Progress`, `Toast`, `ScrollArea`, `Spinner`).
- **Icons**: `lucide-react` uniform `1.75` stroke icons + custom 6-dot constellation `BrandMark`.
- **Rolling Measures**: `@number-flow/react` (MIT) for live `1× / 2× / 4×` and `ml / oz` ingredient amounts and countdown readouts.
- **Motion**: Synchronized 8-step clock (`--dur-*` in `app/globals.css`, `DUR` in `lib/motion.ts`), `SPRING_TACTILE` & `SPRING_SETTLE`, `@property --plinth-mood`, and `prefers-reduced-motion` support (verified by `tests/lib/motion.test.ts`).
