/** Waiting room of a `Slots`. Past it a caller is refused at once instead of joining a line that would never clear. */
const MAX_WAITING = 1_000;

export class SlotsFullError extends Error {
  constructor() {
    super("Too many waiting");
    this.name = "SlotsFullError";
  }
}

/** With this few running, one refusal says nothing yet about how many the other side can take. */
const A_FEW = 4;
/** Every stretch of this length without a refusal doubles the limit, up to where it began. */
const CALM_MS = 30_000;

/** One taken slot. */
export interface Slot {
  /** Safe to call more than once. */
  release: () => void;
  /** The other side said it is overloaded: run fewer from now on. `again` when it refuses the same work once more. */
  slower: (again?: boolean) => void;
  /** It went through: every full round of these allows one more. */
  faster: () => void;
}

/**
 * How many of something may run at once, first come first served. The limit can
 * move: down by a third when the other side refuses work, back up one at a time,
 * and by doubling once the refusals have stopped.
 */
export class Slots {
  private limit: number;
  private active = 0;
  private successes = 0;
  /** Counts the reductions, so one round of refusals lowers the limit once and not once per refusal. */
  private era = 0;
  private refusedAt = 0;
  private readonly waiting: (() => void)[] = [];

  constructor(
    private readonly most: number,
    private readonly maxWaiting = MAX_WAITING,
  ) {
    this.limit = most;
  }

  /** `first` goes ahead of the line, for a caller that already waited once and was turned away. */
  async take({ first = false } = {}): Promise<Slot> {
    this.recover();
    if (this.active >= this.limit) {
      if (!first && this.waiting.length >= this.maxWaiting) throw new SlotsFullError();
      await new Promise<void>((resolve) => (first ? this.waiting.unshift(resolve) : this.waiting.push(resolve)));
    } else {
      this.active += 1;
    }

    const era = this.era;
    let held = true;
    return {
      release: () => {
        if (!held) return;
        held = false;
        this.active -= 1;
        this.recover();
        this.admit();
      },
      slower: (again = false) => {
        this.refusedAt = Date.now();
        if (era !== this.era || (!again && this.active <= A_FEW)) return;
        this.era += 1;
        this.successes = 0;
        this.limit = Math.max(again ? 1 : A_FEW, Math.floor((Math.min(this.limit, this.active) * 2) / 3));
      },
      faster: () => {
        this.successes += 1;
        if (this.successes < this.limit || this.limit >= this.most) return;
        this.successes = 0;
        this.limit += 1;
        this.admit();
      },
    };
  }

  async run<T>(work: () => Promise<T>): Promise<T> {
    const slot = await this.take();
    try {
      return await work();
    } finally {
      slot.release();
    }
  }

  /** Only with nobody in line: under load the successes show how many fit, and a guess would be refused again. */
  private recover() {
    if (this.waiting.length > 0) return;
    while (this.limit < this.most && Date.now() - this.refusedAt >= CALM_MS) {
      this.limit = Math.min(this.most, this.limit * 2);
      this.refusedAt += CALM_MS;
    }
  }

  private admit() {
    while (this.active < this.limit && this.waiting.length > 0) {
      // Counted here, not when the waiter wakes up, or a newcomer could slip in between.
      this.active += 1;
      this.waiting.shift()!();
    }
  }
}
