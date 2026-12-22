import "server-only";

import { generateRecipe, RecipeValidationError, type GenerateHooks, type PourStage } from "@/lib/ai/generate";
import type { RemixContext } from "@/lib/ai/prompts";
import { chat, ProviderError } from "@/lib/ai/provider";
import { beatPour, completePour, failPour, POUR_DEADLINE_MS, POUR_HEARTBEAT_MS, toView, type DrinkView } from "@/lib/db/drinks";
import type { DrinkRow } from "@/lib/db/schema";
import { consumeImageIpBudget, ImageBudgetError, photographDrink } from "@/lib/drink-image";
import type { Order } from "@/lib/domain/order";
import type { RecipePartial } from "@/lib/domain/partial";
import type { Recipe } from "@/lib/domain/recipe";
import { logger } from "@/lib/log";

export type PourErrorCode = "PROVIDER_FAILED" | "RECIPE_INVALID" | "INTERNAL";

export type PourEvent =
  | { type: "stage"; stage: PourStage; attempt?: number; elapsedMs: number }
  /** A piece of the recipe as it is written. Provisional until `complete`. */
  | { type: "partial"; partial: RecipePartial }
  | { type: "complete"; drink: DrinkView; durationMs: number }
  | { type: "error"; code: PourErrorCode };

export type PourOutcome =
  | { ok: true; drink: DrinkView }
  | { ok: false; code: PourErrorCode }
  /** Cancelled because nobody could ever open it. Nothing is reported to anyone. */
  | { ok: false; code: "CANCELLED" };

/** The seams the job depends on, so tests can drive it without a model or a database. */
export interface PourDeps {
  generate: (
    order: Order,
    remix: RemixContext | null,
    hooks: GenerateHooks & { signal: AbortSignal },
  ) => Promise<Recipe>;
  complete: (id: string, order: Order, recipe: Recipe) => Promise<DrinkRow | null>;
  fail: (id: string, code: PourErrorCode) => Promise<void>;
  /**
   * Starts the first photograph, charged to the visitor's picture budget like
   * any other. Its failure, or an exhausted budget, never fails the pour: the
   * drink page then asks through the image route.
   */
  photograph: (row: DrinkRow, clientIp: string) => Promise<unknown>;
  /** Marks the job alive, so a pour whose process died can be told apart from a slow one. */
  beat: (id: string) => Promise<void>;
  deadlineMs: number;
  heartbeatMs: number;
}

const defaultDeps: PourDeps = {
  generate: (order, remix, hooks) => generateRecipe(order, chat, remix, hooks),
  complete: completePour,
  fail: failPour,
  photograph: (row, clientIp) =>
    photographDrink(row, { charge: async () => (await consumeImageIpBudget(clientIp)).allowed }).catch(
      (error: unknown) => {
        if (!(error instanceof ImageBudgetError)) throw error;
        logger("pour", { drinkId: row.id }).info("First photograph skipped: picture budget spent");
        return null;
      },
    ),
  beat: beatPour,
  deadlineMs: POUR_DEADLINE_MS,
  heartbeatMs: POUR_HEARTBEAT_MS,
};

export function pourErrorCode(error: unknown): PourErrorCode {
  if (error instanceof ProviderError) return "PROVIDER_FAILED";
  // The job's own deadline: the bartender took too long, which the guest sees as unavailable.
  if (error instanceof Error && error.name === "TimeoutError") return "PROVIDER_FAILED";
  if (error instanceof RecipeValidationError) return "RECIPE_INVALID";
  return "INTERNAL";
}

/**
 * Runs one accepted pour to the end, whatever happens to the request that
 * started it. A dropped connection no longer throws the drink away: the result
 * lands in the database under the id the browser already holds.
 *
 * `onEvent` is attached before any work starts, so it sees every stage.
 * `done` settles with the recipe's outcome; `settled` also waits for the first
 * photograph, and is what the route hands to `after()` so a graceful shutdown
 * drains it. `cancel()` stops a pour nobody can open (the route calls it once
 * the pour row is gone); the model call is aborted and nothing is stored.
 *
 * The model call is aborted at `deadlineMs`, so a pour never outlives the
 * point where readers start calling it failed, and the job beats every
 * `heartbeatMs` so a pour whose process died is failed within a minute.
 */
export function startPour(
  input: { id: string; order: Order; remix: RemixContext | null; requestId: string; clientIp: string },
  onEvent?: (event: PourEvent) => void,
  deps: PourDeps = defaultDeps,
): { done: Promise<PourOutcome>; settled: Promise<void>; cancel: () => void } {
  const { id, order, remix, requestId, clientIp } = input;
  const log = logger("pour", { requestId, drinkId: id });
  const startedAt = Date.now();
  const emit = (event: PourEvent) => {
    try {
      onEvent?.(event);
    } catch {
      // A listener that throws (a closed stream) must not stop the pour.
    }
  };
  const stage = (name: PourStage, attempt?: number) =>
    emit({ type: "stage", stage: name, attempt, elapsedMs: Date.now() - startedAt });

  let photo: Promise<unknown> = Promise.resolve();
  const cancelled = new AbortController();
  const signal = AbortSignal.any([cancelled.signal, AbortSignal.timeout(deps.deadlineMs)]);
  const heartbeat = setInterval(() => {
    deps.beat(id).catch((error: unknown) => log.warn("Pour heartbeat failed", { error }));
  }, deps.heartbeatMs);

  const done = (async (): Promise<PourOutcome> => {
    try {
      const recipe = await deps.generate(order, remix, {
        onStage: stage,
        // Nobody watches a JSON request, so its model call is not streamed.
        onPartial: onEvent && ((partial) => emit({ type: "partial", partial })),
        signal,
      });
      if (cancelled.signal.aborted) throw cancelled.signal.reason;
      stage("saving");
      const row = await deps.complete(id, order, recipe);
      if (!row) {
        log.info("Pour cancelled before it was stored", { durationMs: Date.now() - startedAt });
        emit({ type: "error", code: "INTERNAL" });
        return { ok: false, code: "INTERNAL" };
      }
      const durationMs = Date.now() - startedAt;
      log.info("Drink poured", { durationMs });
      photo = deps.photograph(row, clientIp).catch((error: unknown) => {
        log.warn("First photograph failed; the drink page can retry it", { error });
      });
      const drink = toView(row);
      emit({ type: "complete", drink, durationMs });
      return { ok: true, drink };
    } catch (error) {
      if (cancelled.signal.aborted) {
        log.info("Pour cancelled: its key never reached a browser", { durationMs: Date.now() - startedAt });
        return { ok: false, code: "CANCELLED" };
      }
      const code = pourErrorCode(error);
      log.error("Pour failed", { error, code, durationMs: Date.now() - startedAt });
      await deps.fail(id, code).catch((failError: unknown) => {
        log.error("Could not mark pour failed", { error: failError });
      });
      emit({ type: "error", code });
      return { ok: false, code };
    } finally {
      clearInterval(heartbeat);
    }
  })();

  const settled = done.then(() => photo).then(
    () => undefined,
    () => undefined,
  );
  return {
    done,
    settled,
    cancel: () => cancelled.abort(new DOMException("Pour cancelled", "AbortError")),
  };
}
