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

They live in `app/globals.css` and are mirrored in `lib/moods.ts`; `tests/lib/moods.test.ts` keeps the two equal and every pair at 7:1 or better. `note` (secondary text) and `rule` (hairlines) are mixed from field and ink, so they are right in every room. `alert` is for errors and deletion only. Tailwind's palette is switched off: a colour that is not one of these does not compile, and `tests/lib/style-tokens.test.ts` fails on one written by hand, on a letter size of its own, and on spacing in pixels.

## Type

- Display: Gloock for Latin, Noto Serif SC 900 for Chinese (`.display`): headings, drink names, mood words and big amounts. Answers to choose from are text, not display, or everything on the order page would shout.
- Text: Bricolage Grotesque, then the system's Chinese sans, then Noto Sans SC. Our own Chinese headings are drawn from one small file that comes with the page (`app/fonts/headline-sc.woff2`); the full Chinese fonts follow once the page works, and drink names use them. After changing a Chinese heading run `pnpm font:headlines`; a test fails until you do. 18px for what is read (the recipe, a main button), 15px for everything around it, 13px for a count on an icon. Fields are 16px, so an iPhone does not zoom into them.
- Every size is a `--text-*` token: `xs sm base lg` for text; `name` (a drink in a row), `mark` (the wordmark), `section`, then `shelf`, `title`, `page`, `step` and `pour`, which grow with the screen. There are no others.
- Amounts and times use tabular figures (`.num`) and roll with NumberFlow when servings or units change. In an ingredient list (`.amounts`) the figures share a right edge and the units a left one.
- An English mood is one word as wide as the screen, never split the way 放/松 is. The glass stands in front of it and covers only the feet of the letters, so the word still reads. On a phone the word sits above the glass.

Not used: all-caps eyebrows, 01/02 numbering, pill badges in rows, walls of cards, decorative icons. A step is numbered because the order matters.

## Shape

Corners are 4px. Hairlines separate, shadows do not: only what floats (dialogs, toasts) has one. A room is one flat colour: no glow behind the glass, no shadow under it. Icons are drawn with a 1.5px line whatever their size, set in `globals.css`. The one thick line is `--bar`: what the glasses stand on, and the mark of the mood you are in. Controls are at least 44px high; focus is a 2px ink outline, 2px off, with the same corner.

## States

What a pointer adds to the ground is `hover`, what a finger adds is `press`, and press is always the darker; on a control that is already ink they are `ink-hover` and `ink-press`. All are mixed from field and ink, on every element that changes those two. Chosen is ink with paper text, everywhere.

A control that is working keeps its size, its place and the focus; the spinner stands where the words were. A copy button says "copied" on itself. A place in the header is underlined from the press, not from the arrival, and any other link to the menu dims while it is on its way (`LinkPending`). No page stands in for another while it loads: an empty outline held the menu back longer than the menu itself takes.

A toast says only what the screen does not show already. What can be taken back is done at once, and the button that did it becomes the undo, in the same place: the eyes and the focus do not move. When a control goes away with its own press, the focus goes to what took its place (`lib/focus.ts`). What cannot (deleting a poured drink) is asked about where it stands. A clock whose step is off the screen shows in the corner (`components/AwayTimer.tsx`).

`.row` is one thing to press in a list: it hangs out by its padding, so its first mark meets the margin. `.option` is a word to choose, `.choice` a block, `.mood-word` a name, `.field` a box to type in. There is one of each.

The footer is the room's ink with paper text, on every page: the room ends on its own darkest colour, never on a white strip.

Layouts: `.room` (home), `.split` (glass left, words right: order, pour and recipe share it, so moving between them leaves both where they were), `.doors` (the menu's moods: the six room colours side by side across the screen; picking one turns the whole menu into that room, and the line under it marks where you are), `.shelf` (drinks standing on one line, on the menu and at home; the line runs to the end of the row even when the drinks do not; `.shelf-even` holds a chosen six or twelve, so every row is full). A row whose first item has padding hangs out by that padding, so its text meets the margin.

A page scrolls as one piece. The order page pins nothing on a wide screen; on a phone only its order button stays at the bottom. The recipe is long, so its glass stays beside it, held at the height where it already stands so that it never slides first.

## The glass

Each photograph has a second file beside it, `…-cut.webp`: the drink alone, for standing on a colour (`lib/cutout.ts`, `cutForField` in `lib/image-levels.ts`). The original is never changed.

- Whiteness becomes transparency, so clear glass takes the room's colour. White inside the drink keeps enough body to read as foam or an ice highlight. A pale rim or handle often has breaks in it; the cut does not enter the glass through one narrower than `RIM_GAP`.
- The page showing through a mug's handle is opened. It is told from overexposed ice by its outline: a gap is smooth, ice is ragged.
- New pictures are cut when they are stored. `pnpm seeds:build cutouts` cuts the house drinks again; `pnpm cutouts:backfill` adds the file to older pictures in the bucket.
- If the cut is missing the page falls back to the photograph multiplied onto the room's colour, then to the drawn glass.

A large glass has one address, whatever the screen (`fullSizeUrl`), so the glass you pressed is the glass already there on the next page. A finished photograph takes the drawn glass's place only when it can be painted at once.

The drawn glass (`GlassDiagram`, `lib/glass.ts`) shows what is really in it while a drink is written or made. Layers are to scale in millilitres. "To top" has no millilitres, so it is hatched up to a dashed line and never given a proportion.

## Motion

Motion marks a change of state and nothing else: a room changing colour, a line written on the ticket, a layer poured, one step replacing another. Durations are `--dur-*` in CSS and `DUR` in `lib/motion.ts`, kept equal by `tests/lib/motion.test.ts`. Everything can be interrupted. With `prefers-reduced-motion` nothing moves and nothing is lost.

## Words

Plain and short, one idea a sentence, 你 and never 您. A state says what is true and what to do next: "离开也没关系，做好会留在「我的吧台」。" Both dictionaries share one TypeScript interface.

## Pictures without a script

`public/og.png` (1200×630) and `docs/screenshots/` are captures of the running site; take them again when the rooms change.

## Built with

`@base-ui/react` for dialogs, tabs and toasts, `lucide-react`, `motion`, `@number-flow/react`, Tailwind v4. Shared pieces are in `components/ui/`.

Every element in every state hangs on `/cn/specimens` (development only; `?only=id,id` for a few). A new element or state goes up there first; `docs/polish-log.md` says why each looks the way it does.
