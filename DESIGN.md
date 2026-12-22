# Design

**One mood, one room.** Picking a mood changes the colour of the whole screen, header included. In the middle stands one glass, large, cut out of its photograph; the mood itself is set in two characters on either side of it. Everything the guest reads is ink on that colour, or ink on a sheet of paper laid on it.

## Colour

Two variables carry every screen: `--field` (what you stand on) and `--ink` (what is written on it). A page says which room it is with `data-room="<mood>"` and the body follows; `data-mood` gives one element a room's colours; `.paper` puts paper and dark ink back.

| Room | Field | Ink |
| --- | --- | --- |
| `unwind` 放松 | `#8bc79e` | `#10281c` |
| `celebrate` 庆祝 | `#f7b64a` | `#391a03` |
| `blue` 低落 | `#98b6ee` | `#101d3d` |
| `romantic` 浪漫 | `#eb9db4` | `#3f0a1f` |
| `spark` 提神 | `#cfdd5c` | `#263008` |
| `reflect` 独处 | `#b5a8d6` | `#1f1438` |
| paper | `#fffdf6` | `#17130f` |

They live in `app/globals.css` and are mirrored in `lib/moods.ts`; `tests/lib/moods.test.ts` keeps the two equal and every pair at 7:1 or better. `note` (secondary text) and `rule` (hairlines) are mixed from field and ink, so they are right in every room. `alert` is for errors and deletion only. Tailwind's palette is switched off: a colour that is not one of these does not compile.

## Type

- Display: Gloock for Latin, Noto Serif SC 900 for Chinese (`.display`, all headings, names, big amounts).
- Text: Bricolage Grotesque, then the system's Chinese sans, then Noto Sans SC. 16px or larger for reading, 15px at the smallest.
- Amounts and times use tabular figures (`.num`) and roll with NumberFlow when servings or units change.
- An English mood is one word beside the glass, sized to its own width. It is never split the way 放/松 is.

Not used: all-caps eyebrows, 01/02 numbering, pill badges in rows, walls of cards, decorative icons. A step is numbered because the order matters.

## Shape

Corners are 4px. Hairlines separate, shadows do not: only what floats (dialogs, toasts) has one. Controls are at least 44px high; focus is a 3px ink outline.

Layouts: `.room` (home), `.split` (glass left, words right: order, pour and recipe share it, so moving between them leaves both where they were), `.shelf` (drinks standing on one line, on the menu and at home).

## The glass

Each photograph has a second file beside it, `…-cut.webp`: the drink alone, for standing on a colour (`lib/cutout.ts`, `cutForField` in `lib/image-levels.ts`). The original is never changed.

- Whiteness becomes transparency, so clear glass takes the room's colour. White inside the drink keeps enough body to read as foam or an ice highlight.
- The page showing through a mug's handle is opened. It is told from overexposed ice by its outline: a gap is smooth, ice is ragged.
- New pictures are cut when they are stored. `pnpm seeds:build cutouts` cuts the house drinks again; `pnpm cutouts:backfill` adds the file to older pictures in the bucket.
- If the cut is missing the page falls back to the photograph multiplied onto the room's colour, then to the drawn glass.

The drawn glass (`GlassDiagram`, `lib/glass.ts`) shows what is really in it while a drink is written or made. Layers are to scale in millilitres. "To top" has no millilitres, so it is hatched up to a dashed line and never given a proportion.

## Motion

Motion marks a change of state and nothing else: a room changing colour, a line written on the ticket, a layer poured, one step replacing another. Durations are `--dur-*` in CSS and `DUR` in `lib/motion.ts`, kept equal by `tests/lib/motion.test.ts`. Everything can be interrupted. With `prefers-reduced-motion` nothing moves and nothing is lost.

## Words

Plain and short, one idea a sentence, 你 and never 您. A state says what is true and what to do next: "离开也没关系，做好会留在「我的吧台」。" Both dictionaries share one TypeScript interface.

## Pictures without a script

`public/og.png` (1200×630) and `docs/screenshots/` are captures of the running site; take them again when the rooms change.

## Built with

`@base-ui/react` for dialogs, tabs and toasts, `lucide-react`, `motion`, `@number-flow/react`, Tailwind v4. Shared pieces are in `components/ui/`.
