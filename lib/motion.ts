/**
 * The site's motion clock. Motion marks a change of state and nothing else:
 * a room changing colour, a line printed on the ticket, a layer poured.
 *
 * `app/globals.css` holds the same durations as `--dur-*`, so CSS and `motion.*`
 * run together; `tests/lib/motion.test.ts` fails when they drift apart.
 * Everything can be interrupted, and MotionRoot honours prefers-reduced-motion.
 */
export const DUR = {
  press: 0.12,
  /** Anything leaving. */
  exit: 0.14,
  /** Hover, selection, a small note appearing. */
  feedback: 0.16,
  /** A line printed on the ticket. */
  print: 0.3,
  /** One step or view replacing another. */
  turn: 0.38,
  /** A room changing colour. */
  field: 0.55,
  /** A layer poured into the glass. */
  pour: 0.7,
} as const;

export const EASE_OUT: [number, number, number, number] = [0.2, 0.8, 0.2, 1];
export const EASE_IN: [number, number, number, number] = [0.4, 0, 1, 1];
