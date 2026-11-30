# Design

MoodShaker is a **printed order ticket**. A guest says how the evening feels; the
bartender writes it down on paper — term, dot leader, value — and stamps it when
the drink is poured. The site is that piece of paper on the bar.

This supersedes the "specimen catalogue" contract. Bone ground with a Fraunces
headline and one brick-red button is the default look of every AI consumer
product, so the serif is retired and the ticket is the device.

## Tokens (app/globals.css)

| Token | Value | Use |
| --- | --- | --- |
| `bone` | `#fbf9f4` | receipt paper, page field, ticket body |
| `surface` | `#f1eee6` | quiet fills, hover rows |
| `ink` | `#1a1815` | text, selected state, primary fill; a warm near-black, not a violet one |
| `note` | `#6b675f` | secondary notes only, never running text |
| `brand` | `#c2402f` | the stamp, and the primary action on hover |
| `desk` | `#ddd7c8` | the surface a ticket sits on; shows through its tear |
| `night` | `#14120f` | the desk after hours: the footer |
| mood fields | `lib/moods.ts` | unchanged, they are product data |

Mood fields stay mid-light: drinks are laid on them with
`mix-blend-mode: multiply` (`.specimen`).

## Type

Two voices, neither of them a serif.

- **Grotesk** (`--font-sans`, `--font-display`): Hanken Grotesk with Noto Sans
  SC. Headlines, body, and anything pressed.
- **Mono** (`--font-mono`, `--font-ticket`): JetBrains Mono. Every line a guest
  would read on the paper — the ticket header, labels, values, the guest note,
  the stamp, the total. Latin only; Chinese stays in the grotesk.

Four token sizes — `small`, `body`, `lead`, `head` — plus the two utilities that
carry a page: `.title` (the page title) and `.text-section` (the step below it,
used for the recipe's 原料 / 做法 and the row of other drinks, so a long page
has one title and section heads that answer to it). Headlines are weight 700
(600 in Chinese) with tight tracking; the old display serif is gone from
`app/layout.tsx`.

**Every weight is a real file.** Hanken Grotesk loads 400/500/600/700 and Noto
Sans SC 400/500/600; `font-synthesis-weight: none` on `body` makes the browser
use the nearest real face rather than smearing bold out of 500. Headline weight
was previously synthesised, which is most of why the type looked coarse.

The registry's radii are all `0`: its 2px would round every button against an
otherwise square page.

## The ticket

Utilities in `app/globals.css`:

- `.ticket` — paper with two shadows (its own edge, then the lift off the desk),
  a 5% fibre grain, padding `1.625rem 1.375rem 0`.
- `.ticket-tear` — the perforated foot, punched as a mask so the desk shows
  through; negative inline margin so it spans the full ticket width.
- `.leader` — the dotted run between a term and its value (`flex: 1`).
- `.stamp` — brand-red outline, mono, uppercase, rotated `-8deg`; used once, when
  the drink exists. The home ticket and the drink sheet print the same stamp.
- `.edge` — the small mono uppercase label used for ticket headers and terms,
  12px with `0.11em` tracking.

A row on the home ticket is `term · · · value`: `.edge` label, `.leader`, value
at `0.94rem`. That example header reads `No. 0001`. The menu and the drink
sheet do not rebuild this paper: they use coss `Card` and `Table`.
The drink sheet still prints a stable four-digit slip number from the slug.

## Rules

- The home page opens on the promise, not the name: the name is in the header.
  The mood picker is the palette, each mood a block of its own colour.
- Show the product with its own content. "From mood to glass" is one guest's
  real order and the drink it became, written on the ticket, not three captions.
- Navigation is plain text that underlines when pointed at or current; the
  header action is a coss `Button`.
- A drink is always a specimen: its photograph on its mood's field, nothing else
  in the tile. Name and facts sit outside the tile.
- One accent. It appears as the stamp and on hover of the primary action, never
  as a resting fill on every control.
- No eyebrow labels, no gradients, no resting shadows on content, no decorative
  hairline rules. Separate with space and tone; the ticket's rules are the only
  lines we draw.
- Headlines two lines at most. Running text is full ink, 16px or more.
- Chinese is set looser than Latin (`line-height: 1.7`, no negative tracking) and
  measured in `em`, not `ch`; `.measure` holds the reading column for both.
- A link that is the title of a drink underlines on hover; the accent red stays
  with the stamp, the liquid and the primary action.
- Every page closes with the block wordmark in `SiteChrome.tsx`. "你调过的"
  lists this browser's drinks as numbered slips, not grey chips.
- The browser chrome takes the paper colour (`themeColor` and the manifest are
  bone); the footer is the only dark surface, and its focus ring and selection
  flip to bone there.

## Components

- coss ui (`@coss/ui`, Base UI, MIT) in `components/coss/`. Do not hand-write a
  primitive the registry ships.
- `components/action-button.tsx` wraps coss `Button` at its `xl` size — the one
  product decision about the action. Never add a `text-*` utility inside the
  wrapper: tailwind-merge drops the registry's `text-primary-foreground` and the
  label disappears into the fill.
- The questionnaire is built from the registry: mood tiles, answer cards and the
  spirits list are coss `Toggle`; steps and the submit are `Button`; the guest
  note is `Textarea`.
- The **strength choice** draws a tumbler in SVG and fills it with the mood's
  accent to the strength asked for; the answer is a picture of the pour, not a
  bar chart.
- Secondary buttons carry a hairline (`border-ink/30`) because the registry's
  grey fill is invisible on bone; the primary is ink and turns brand on hover.
  The answered-order chips on the questionnaire pass `bg-bone/80` so they read
  as slips laid on the mood field.
- The menu's empty state keeps the filtered mood's field and stands the empty
  shaker on it — the slip is blank, the mood is not.
- A private drink without its photograph shows the shaker on the field with the
  photograph's own progress under it, not a line of text floating in an empty
  box. The wait screen lists its work as a printed checklist: a filled box for a
  line done, an empty one for a line not reached.
- Every question ends on one coss `Progress` rule that fills across the four
  questions; the step counter beside it (`第 2 问，共 4 问`) is mono.
- The drink sheet's ticket is the home ticket in coss clothes: a named header
  row, `.edge` terms, values, and the stamp in the footer. Cards elsewhere
  (menu, related drinks) have no frame: the specimen's field is the boundary.
- Buttons, the note field and the multi-select spirits list come from the
  registry. The **single-choice groups** (mood, strength, style) are a native
  `type="radio"` inside a styled `<label>`: coss `Radio` is a fixed-size dot and
  cannot host a colour tile or a drawn glass, and a single-choice question must
  announce itself as a radio, not as a pressed button. This is the one
  deliberate exception, and it is why the e2e suite can still query by role.
- Motion is the `motion` package, not hand-written CSS. Entrances, scroll
  reveals, the question-to-question turn, the shaker and the plinth drift are
  `motion.*` elements driven by the helpers in `lib/motion.ts` (`enter`,
  `reveal`, `revealPicture`, `stepEnter`); `MotionRoot` applies
  `reducedMotion="user"` to all of them. A photograph multiplied onto a mood
  field animates the field and glass together (`Specimen`'s `entrance`) or the
  `<img>` itself (`MotionImage`), never a wrapper around the bare photograph.
  The waits use coss `Progress` (`PourProgress`) and `Skeleton`; errors use
  coss `Alert`. `globals.css` keeps only the `skeleton` keyframe and the
  reduced-motion floor. Every helper tags its element `data-motion`, and a
  `<noscript>` rule in `app/layout.tsx` shows tagged elements when script is
  off, because the hidden start state is written into the server HTML. Do not
  match on inline `opacity:0` instead: the plinth's crossfade layers use it too.

## Motion

One clock, in two places: `--dur-*` in `app/globals.css` for CSS, `DUR` in
`lib/motion.ts` for `motion.*` elements. They must agree; `tests/lib/motion.test.ts`
fails when they drift. A change belongs to exactly one of these classes.

| Token | Value | Belongs to |
| --- | --- | --- |
| `press` | 100ms | press-in; release is `feedback` |
| `exit` | 140ms | anything leaving: a question, a hint, the old page |
| `feedback` | 200ms | hover, selection, colour, underline, enabled/disabled |
| `turn` | 380ms | an arrival the guest meets repeatedly: question to question, new rows |
| `enter` | 560ms | a first visit, a scroll reveal |
| `field` | 600ms | a whole mood field changing colour |
| `develop` | 700ms | a photograph developing in the tray |
| `ambient` | 1600ms | the plinth's signature crossfade, and looping pulses |

Curves: `EASE_OUT` (`0.16,1,0.3,1`) for everything that arrives; `EASE_IN`
(`0.4,0,1,1`) for everything that leaves, and only for that; `EASE_IN_OUT`
(`0.65,0,0.35,1`) for symmetric motion — the plinth crossfade and looping
pulses. Linear for the wait bar's creep. No springs.

- Stagger is 40ms a beat, capped at five beats for a page entrance and three for
  an in-page group. Things leave without a stagger.
- Displacement has three steps only: `y 12` (arrival), `x ±16` (a turn),
  `y 6` (a small note). Scale belongs to photographs (`1.02 → 1`), never to a
  coloured field, which would grow into its neighbours.
- A thing arriving mid-animation retargets rather than being dropped: a quick
  Back after Next lands where the guest last pressed.
- Anything that can appear at the foot of a screen keeps its slot and changes
  opacity, so the page does not jump under the guest's thumb.
- One announcement per state change: the waiting screen's `role="status"`, a
  focused heading, or a button's `aria-busy` — never two at once.
- The home plinth's slow crossfade is the signature move. A mood the guest picks
  themselves crosses in `field` time; the ambient rotation keeps `ambient`.
- The wait is alive and honest: the shaker works in bursts, lines of work tick
  off with a drawn check, a clock counts, the bar slows without pretending to
  finish, and the finished state holds long enough to be read.
- Everything respects `prefers-reduced-motion`: looping and drifting stop, and
  `[data-motion]` entrances are shown at once by the stylesheet rather than
  fading.

Write transition lists that name the property — `[background-color,color,scale]`,
never `transition-all`. Tailwind v4 compiles `scale` and `translate` into their
own properties, so `transition-transform` does not animate them. A list of
colours includes `color`, or the label flips a frame before the fill.

## Pictures

- Generated drinks are shot by `buildImagePrompt` as studio specimens on pure
  white, then prepared by `lib/image-levels.ts`.
- Seed drinks live in `public/drinks/`, named by slug and a hash of the picture.
- The provider's "AI 生成" mark is left in place; the footer says the photographs
  are AI-generated.

## Still to do

Nothing is pending in the ticket system. The next look at the site should start
from the rendered pages, not this document.
