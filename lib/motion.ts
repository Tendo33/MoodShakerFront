/**
 * The site's motion language, in one place.
 *
 * One class of change gets one duration and one curve. The numbers are mirrored
 * in `app/globals.css` as `--dur-*` custom properties, so CSS transitions and
 * `motion.*` elements run on the same clock; `tests/lib/motion.test.ts` fails if
 * the two drift apart. See DESIGN.md, "Motion".
 *
 * Every entrance helper tags its element `data-motion`. The hidden start state
 * is written into the server HTML, so a <noscript> rule and a
 * prefers-reduced-motion rule in app/globals.css show tagged elements when
 * there is no script to play the entrance, or when motion is unwanted.
 */
const TAG = { "data-motion": "" } as const;

/** Seconds, for `motion` transitions. */
export const DUR = {
  /** Press-in. Release is handled by `feedback`. */
  press: 0.1,
  /** Anything leaving: a step, a hint, the old page. */
  exit: 0.14,
  /** Hover, selection, colour, underline, disabled and enabled swapping. */
  feedback: 0.2,
  /** An arrival the guest meets repeatedly: question to question, filtered rows. */
  turn: 0.38,
  /** A first visit and a scroll reveal. */
  enter: 0.56,
  /** A whole mood field changing colour. */
  field: 0.6,
  /** A photograph developing in the tray. */
  develop: 0.7,
  /** The plinth's signature crossfade, and looping pulses. */
  ambient: 1.6,
} as const;

/** Entrances and feedback: everything that arrives. */
export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
/** Leaving only. */
export const EASE_IN: [number, number, number, number] = [0.4, 0, 1, 1];
/** Symmetric loops and the plinth crossfade. */
export const EASE_IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];

/** Critically-damped tactile spring for micro-controls, hearts, and segmented thumbs (zero rubbery bounce). */
export const SPRING_TACTILE = { type: "spring" as const, stiffness: 520, damping: 34, mass: 0.8 };
/** Critically-damped architectural spring for spatial layout glides and active selection indicators. */
export const SPRING_SETTLE = { type: "spring" as const, stiffness: 360, damping: 34, mass: 1 };

/** The beat between items that arrive together. Nothing leaves in a stagger. */
export const BEAT = 0.04;
/**
 * Long queues stop being a rhythm and start being a wait: a page entrance
 * never delays past five beats, an in-page group past three.
 */
const stagger = (index: number, cap: number) => Math.min(Math.max(index, 0), cap) * BEAT;

/** How far things travel. Three steps, no more. */
const RISE = 12;
export const STEP_SHIFT = 16;
export const NUDGE = 6;

export const TRANSITION_PRESETS = { enter: DUR.enter, turn: DUR.turn } as const;

/** Arrives with the page: rises and fades in, one beat later for each index. */
export function enter(index = 0) {
  return {
    ...TAG,
    initial: { opacity: 0, y: RISE },
    animate: { opacity: 1, y: 0 },
    transition: { duration: DUR.enter, delay: stagger(index, 5), ease: EASE_OUT },
  };
}

/** Rises into place once, as it comes into view. */
export function reveal(index = 0) {
  return {
    ...TAG,
    initial: { opacity: 0, y: RISE },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: "some" as const },
    transition: { duration: DUR.enter, delay: stagger(index, 3), ease: EASE_OUT },
  };
}

/** A photograph settles from slightly large once it is in view. Never a coloured field: only the glass scales. */
export function revealPicture(index = 0) {
  return {
    ...TAG,
    initial: { opacity: 0, scale: 1.02 },
    whileInView: { opacity: 1, scale: 1 },
    viewport: { once: true, amount: "some" as const },
    transition: { duration: DUR.enter, delay: stagger(index, 3), ease: EASE_OUT },
  };
}

/**
 * A tile in a list: the whole item rises so its field and photograph move as
 * one, at a column order the caller passes so a row does not start on one frame.
 */
export function card(index = 0) {
  return {
    ...TAG,
    initial: { opacity: 0, y: RISE },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: "some" as const },
    transition: { duration: DUR.turn, delay: stagger(index, 3), ease: EASE_OUT },
  };
}

/** A question's parts arrive from the side the guest is heading to; the first question rises like any entrance. */
export function stepEnter(direction: "forward" | "back" | null, index = 0) {
  const from =
    direction === "forward" ? { x: STEP_SHIFT } : direction === "back" ? { x: -STEP_SHIFT } : { y: RISE };
  return {
    ...TAG,
    initial: { opacity: 0, ...from },
    animate: { opacity: 1, x: 0, y: 0 },
    transition: { duration: DUR.turn, delay: stagger(index, 3), ease: EASE_OUT },
  };
}

/** A small note appearing under something: a hint, an error, a confirmation. */
export function notice(delay = 0) {
  return {
    ...TAG,
    initial: { opacity: 0, y: NUDGE },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } },
    transition: { duration: DUR.feedback, delay, ease: EASE_OUT },
  };
}

/** Text that is replaced in place — a step counter, a button label — crosses in on opacity alone. */
export function swap() {
  return {
    ...TAG,
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } },
    transition: { duration: DUR.feedback, ease: EASE_OUT },
  };
}

/** Icon morph in place: subtle optical scale + opacity on the feedback/exit clock. */
export function iconSwap() {
  return {
    ...TAG,
    initial: { opacity: 0, scale: 0.84 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.84, transition: { duration: DUR.exit, ease: EASE_IN } },
    transition: { duration: DUR.feedback, ease: EASE_OUT },
  };
}

/** Tabular counter tick: slides subtly in the causal direction of change. */
export function numberTick(dir: 1 | -1 = 1) {
  return {
    ...TAG,
    initial: { opacity: 0, y: dir * -NUDGE },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: dir * NUDGE, transition: { duration: DUR.exit, ease: EASE_IN } },
    transition: { duration: DUR.feedback, ease: EASE_OUT },
  };
}

/** Directional tab-panel crossfade aligned with the sliding tab indicator. */
export function panelSwitch(dir: 1 | -1 = 1) {
  return {
    ...TAG,
    initial: { opacity: 0, x: dir * NUDGE },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -dir * NUDGE, transition: { duration: DUR.exit, ease: EASE_IN } },
    transition: { duration: DUR.feedback, ease: EASE_OUT },
  };
}

/**
 * A receipt coming out of a printer: the sheet grows down from its head once,
 * with a hair of settling at the foot, then stays. Used where the ticket is the
 * content — the printed order — and not on every card.
 */
export function ticketFeed(delay = 0) {
  return {
    ...TAG,
    initial: { clipPath: "inset(0 0 100% 0)", y: -NUDGE },
    animate: { clipPath: "inset(0 0 0% 0)", y: 0 },
    transition: { duration: DUR.turn, delay, ease: EASE_OUT },
  };
}

/**
 * A rubber stamp brought down: it arrives large and off its angle, then lands
 * short and settles. The landing is quicker than the approach, which is what
 * makes it read as pressed rather than faded in.
 */
export function stampPress(delay = 0) {
  return {
    ...TAG,
    initial: { opacity: 0, scale: 1.35, rotate: -14 },
    animate: { opacity: 0.9, scale: 1, rotate: -8 },
    transition: { duration: DUR.turn, delay, ease: EASE_IN_OUT },
  };
}

// The shaker in the wait screen and the shadow shaker beside a photograph:
// rocks left and right, then rests. The first 70% of the loop is the shaking.
const SHAKE_TIMES = [0, 0.07, 0.14, 0.21, 0.28, 0.35, 0.42, 0.49, 0.56, 0.63, 0.7, 1];
export const SHAKER = {
  rotate: [0, -17, 17, -17, 17, -17, 17, -17, 17, -17, 0, 0],
  x: ["0%", "-4%", "4%", "-4%", "4%", "-4%", "4%", "-4%", "4%", "-4%", "0%", "0%"],
  y: ["0%", "-6%", "-4%", "-6%", "-4%", "-6%", "-4%", "-6%", "-4%", "-6%", "0%", "0%"],
};
/** The same shake, quieter, for the small shaker standing in for a missing photograph. */
export const SHAKER_SOFT = {
  rotate: [0, -6, 6, -6, 6, -6, 6, -6, 6, -6, 0, 0],
  x: ["0%", "-1.4%", "1.4%", "-1.4%", "1.4%", "-1.4%", "1.4%", "-1.4%", "1.4%", "-1.4%", "0%", "0%"],
  y: ["0%", "-2%", "-1.4%", "-2%", "-1.4%", "-2%", "-1.4%", "-2%", "-1.4%", "-2%", "0%", "0%"],
};
export const SHAKER_REST = { rotate: 0, x: "0%", y: "0%" };
export const SHAKER_TRANSITION = {
  duration: 3,
  times: SHAKE_TIMES,
  ease: EASE_IN_OUT,
  repeat: Infinity,
} as const;
export const SHAKER_LOOPS = SHAKER_TRANSITION;
