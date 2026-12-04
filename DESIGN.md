# Design

MoodShaker is a **printed order ticket**. A guest says how the evening feels; the
bartender writes it down on paper — term, dot leader, value — and stamps it when
the drink is poured. The site is that piece of paper on the bar.

This supersedes the "specimen catalogue" contract. The ticket is the device;
the headlines are the bar's cocktail list. A soft old-style serif on bone is
the default AI-product look, so the serif here is a high-contrast Didone and
Song, the faces of a printed drinks list, not a Fraunces.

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
| mood fields | `lib/moods.ts`, mirrored in `@theme` | six spot inks on one OKLCH lightness plane; product data |

The six fields are calibrated in OKLCH (L 0.82-0.88, C 0.03-0.11) so side by
side they read as one ink set: sage, saffron, smoke blue, dried rose, lime leaf,
flax. `lib/moods.ts` holds the hex and its oklch twin, and `tests/lib/moods.test.ts`
fails when the stylesheet drifts from it. A drink is a white-backdrop photograph
laid on its field with `mix-blend-mode: multiply` (`.specimen`). Cutting
the white out also removes white that belongs to the drink, such as a head of
foam. Stage stills and question art stay cut out and do not multiply.

## Type

Three voices. The list, the conversation, the ticket.

- **Didone / Song** (`--font-display`): Bodoni Moda (variable, optical size)
  for Latin and Noto Serif SC for Chinese. Every `h1`–`h3`, drink names, the
  plinth caption, the guest's quoted note. Latin at 600, Chinese at 700; the
  contrast between hairline and stem is what makes a headline read as a
  drinks list rather than an app. `.flourish` is the italic Didone for a
  decorative figure or word — a step number, a "No." — never running text.
- **Grotesk** (`--font-sans`): Hanken Grotesk with Noto Sans SC. Body,
  controls, answer labels, and `.label` headings that are labels, not titles.
- **Mono** (`--font-mono`, `--font-ticket`): JetBrains Mono, Latin only. The
  ticket's terms and numbers, the stamp. Chinese `.edge` labels switch to the
  sans at 13px: mono has no Chinese glyphs, and a fallback sans stretched by
  mono tracking was the stiffest thing on the page.

Four token sizes — `small`, `body`, `lead`, `head` — plus the utilities that
carry a page. The order is `.headline` (the home promise, the largest line),
then `.title` (a page such as the menu or a question), then `.drink-name`,
then `.text-head`, then `.text-section` (原料 / 做法 and the row of other
drinks), then `.caption` (the name under a plate, and the three step headings:
18px up to 1.2rem, display face, optical size 24, strictly under the
1.25rem floor of `.text-section`). The fact under that name is `.edge`. None of them is a poster. The
description under a drink's name is body. Sections step apart with
`.section-gap` (3.5–6rem). A title uses `mt-8` before what it introduces. The
footer keeps `mt-32`: that gap is the page becoming night.

**Every weight is a real file.** `font-synthesis-weight: none` on `body` makes
the browser use the nearest real face rather than smearing bold. Noto Serif SC
loads 500/600/700 and, like the sans, is fetched by unicode-range slice, never
preloaded.

The registry's radii are all `0`: its 2px would round every button against an
otherwise square page.

## The ticket

Utilities in `app/globals.css`:

- `.ticket` — paper with two shadows (its own edge, then the lift off the desk),
  a two-scale paper grain (a fine tooth and a slow mottle, one 220px tile),
  padding `1.625rem 1.375rem 0`.
- `.ticket-tear` — the perforated foot, punched as a mask so the desk shows
  through; negative inline margin so it spans the full ticket width.
- `.leader` — the dotted run between a term and its value (`flex: 1`).
- `.stamp` — brand-red outline, mono, uppercase, rotated `-8deg`; used once, when
  the drink exists. The home ticket and the drink sheet print the same stamp.
- `.edge` — the small mono uppercase label used for ticket headers and terms,
  12px with `0.11em` tracking.

A row on the home ticket is `term · · · value`: `.edge` label, `.leader`, value
at `0.94rem`. That example header reads `No. 0001`. When the spirit code is
`other`, the drink sheet prints the first ingredient in that row. `其他` is a
gallery filter, not a thing to pour. The drink sheet still prints a stable
four-digit slip number from the slug. The reason this drink was poured is a
line on that ticket, under the rows and above the stamp, a step quieter than
the values. It has no label. On that sheet the glass is a plate on the
paper, and the name, one sentence and the ticket sit beside it in the width
of a slip. On a wide screen the plate is four by five and stops at its own foot.
The home page opens and closes on the same five-column square: the opener sits
in columns 8–12 beside a six-column promise, and the last glass fills the first
five columns with the close beside it. A dead end stands the shaker on a
square, at most 26rem. The menu, at home and in the gallery, is one grid of
four-by-five plates. The first gallery tiles are not posters. None of these
plates paints the width of the page.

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
- Every page closes with the blind-debossed wordmark in `SiteChrome.tsx` (no ink, two hairline
  shadows on the night), capped at 5.5rem so it signs the page without outshouting
  the promise, over a numbered index of the six mood inks. "你调过的"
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
- The questionnaire is built from the registry: the spirits shelf is coss
  `Toggle`, one bottle per toggle; steps and the submit are `Button`; the guest
  note is `Textarea`.
- **Every answer is photographed.** Strength, skill, style and each spirit have
  a still life in `public/questions/`, shot by `pnpm art:build`
  (`scripts/build-question-art.ts`, the c2a image gateway) and lit and cut out
  like the drinks, on a real alpha channel, so it sits on the card's paper. The answer's name is
  set in the display serif, its note in the sans. A chosen answer takes an ink
  inset ring and the wait screen's filled box with its check drawn in
  (`Picked`); the photograph develops in once (`develop`, `1.02 → 1`) and leans
  to `1.04` on hover. On a phone the skill answers lie flat, picture beside text.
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
  questions; the step counter beside it is an italic Didone figure (`.flourish`).
- The drink sheet's ticket is the home ticket: a named header row, `.edge`
  terms, dotted leaders, values, and the stamp. Cards elsewhere (menu, related
  drinks) have no frame: the specimen's field is the boundary.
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
  finish, and the finished state holds long enough to be read. The server
  returns the drink whole, so once it exists the worked lines give way in the
  same slot to the receipt — the name and the first five ingredient lines — for
  the beat before the drink's page opens.
- Everything respects `prefers-reduced-motion`: looping and drifting stop, and
  `[data-motion]` entrances are shown at once by the stylesheet rather than
  fading.
- A tick is drawn, never toggled: one path, one stroke, `feedback` duration, in
  the wait screen, on the answer photographs and in the ingredient list. A
  ticked ingredient's strike-through is laid down and only its colour moves, so
  an untick fades the line out instead of cutting it.
- A label that changes in place shares one cell with its replacement
  (`CopyLink`): the button is as wide as the longer label, and the swap is a
  crossfade, so nothing beside it moves. The button's accessible name follows
  the visible label, and one live region announces the change.
- A screen that hands over inside one page leaves on `exit` and the next mounts
  after it — the private drink's skeleton to its sheet. The mood field sits
  outside the handover and is painted, not eased, so it never sweeps from paper
  under the skeleton; the arriving sheet hands focus to its heading, and only
  when nothing else holds it.
- A client-side route change is not crossfaded. The arriving page's own entrance
  is the arrival; a document-level view transition snapshots the entering
  elements while they are still hidden at `opacity: 0` and then jumps when the
  snapshot ends. The language switch is a real document navigation and keeps its
  cross-fade, so the window never flashes white. A link whose page has not been
  prefetched shows `LinkHint` instead: a hairline along its foot that appears
  only after 120ms of real waiting, so a fast navigation never flashes it.
- The native `<dialog>` is the one entrance CSS owns: it rises 6px and fades on
  `feedback`, and stays in the tree while it leaves on `exit` (`allow-discrete`
  on `display`/`overlay`). Its backdrop moves on opacity alone, because a
  discrete `display`/`overlay` transition is what Safari has failed to animate;
  a message line that can be empty keeps its line (`BackupPanel`).
- Only three durations are written raw: the wait bar's one-second linear creep,
  the 120ms delay before a pending hint shows, and the 0.01ms reduced-motion
  floor. Everything else names a token.

Write transition lists that name the property — `[background-color,color,scale]`,
never `transition-all`. Tailwind v4 compiles `scale` and `translate` into their
own properties, so `transition-transform` does not animate them. A list of
colours includes `color`, or the label flips a frame before the fill.

## Pictures

- Generated drinks are shot by `buildImagePrompt` as studio specimens on pure
  white, then prepared by `whitenBackground` in `lib/image-levels.ts`: lifted,
  framed at the house size, and faded at the rim. The page multiplies that white
  away. A cut would also take the white head off a sour. WebP is written with
  `alphaQuality` so a still life that does have a matte keeps it.
- Seed drinks live in `public/drinks/`, named by slug and a hash of the picture.
- The provider's "AI 生成" mark is left in place; the footer says the photographs
  are AI-generated.

## The order desk and make mode

- On a wide screen the questionnaire is a split desk, as tall as the question
  on it. Mood answers are squares, three across. The live order ticket
  (`OrderTicket`, sticky, left) prints a line as each question is answered and
  leaves the rest as a dash; a passed line leads back to its question. On a
  phone the answered chips at the foot carry the order. The wait screen shows
  the same ticket.
- The home mood picker is a printer colour index: six numbered chips ruled by 1px
  gaps, the chosen one inked with its own colour as a rule along its foot, and
  the one-line note for the mood under the strip. The plinth glass sits on a
  square of its mood colour, in the five columns at the right of the promise.
  The field is flat colour.
- The header is sticky. A hairline fades in once the page has moved
  (`ScrollRule` sets `data-scrolled` on the root), and `scroll-padding-top`
  keeps anchors and question titles clear of it.
- The facts on the drink sheet are the home ticket (`.ticket`, `.leader`,
  `.stamp`), not a table in a card.
- Make mode: `IngredientChecklist` switches volumes between as written, oz and
  tbsp (ml and cl only; dashes and wedges are left alone), and `MethodSteps`
  quiets the other steps while one is pointed at.
- A `Specimen` given `transitionName` is wrapped in React `ViewTransition`
  (`share=morph`, `default=none`), so a glass morphs from its menu tile to its page.
- The menu card is shown before it is sent: "Save menu card" renders the canvas
  card (bone-paper order slip on the mood field, display title, dotted leaders,
  vermilion stamp) into a dialog on both private and public drink pages.
- On phones the gallery collapses its four filter axes behind one tonal bar so
  the first row of drinks stays above the fold, keeping an active-filter count
  and reset link alongside it.
- The header is solid bone rather than translucent: the hairline marks the edge
  once the page moves, and text scrolling under a blurred bar read as a smudge.
- Signature motion lives in `lib/motion.ts`: `ticketFeed` prints a ticket down
  from its head, `stampPress` brings the stamp down from 1.35 and -14deg to 1 and
  -8deg (with an ink-mottled mask on `.stamp`). `DevelopedImage` develops from
  blur 10px, brightness 1.1 and scale 1.03.

## Still to do

- The menu tiles could take a small parallax on hover.

The next look at the site should start from the rendered pages, not this document.
