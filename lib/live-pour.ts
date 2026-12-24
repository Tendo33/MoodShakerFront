"use client";

import { useSyncExternalStore } from "react";
import {
  rememberEditToken,
  removeSavedDrink,
  saveDrink,
  saveLastOrder,
  stashPouredDrink,
  streamPourDrink,
  useSavedDrinks,
  type LastOrder,
  type StreamPourStage,
} from "@/lib/client";
import { applyPartial, EMPTY_PARTIAL, type PartialRecipe } from "@/lib/domain/partial";
import { DRAFT_KEY } from "@/lib/order-draft";
import type { Locale } from "@/lib/i18n";

/**
 * Pours being written right now. They live outside React, so a pour started on
 * the order form goes on being read while the page changes to the drink's own
 * address, and while the guest looks around and comes back.
 */
export interface LivePour {
  order: LastOrder;
  partial: PartialRecipe;
  stage: StreamPourStage | null;
  /** `lost`: the line went quiet but the server is still pouring; the drink page asks for it instead. */
  status: "pouring" | "lost" | "failed" | "done";
}
export type FailedPour = LivePour & { id: string };

const pours = new Map<string, LivePour>();
/** Failed ones the guest is done with. Their page can still say what happened. */
const settled = new Set<string>();
const listeners = new Set<() => void>();

function update(id: string, change: Partial<LivePour>) {
  const pour = pours.get(id);
  if (!pour) return;
  pours.set(id, { ...pour, ...change });
  changed();
}

const NONE: FailedPour[] = [];
let failures = NONE;
/** Failures already told to someone who had left the page. */
const told = new Set<string>();

function changed() {
  failures = [...pours].filter(([id, pour]) => pour.status === "failed" && !settled.has(id)).map(([id, pour]) => ({ ...pour, id }));
  for (const listener of listeners) listener();
}

/** Pours that came to nothing and were neither sent again nor taken off the list. */
const useFailedPours = () => useSyncExternalStore(subscribe, () => failures, () => NONE);
/** Everything this browser ordered. A backup can bring back the placeholder of a pour that failed since: that one counts as failed. */
export function usePours() {
  const saved = useSavedDrinks() ?? [];
  const failed = useFailedPours();
  return { failed, poured: saved.filter((drink) => !failed.some((pour) => pour.id === drink.id)) };
}
export function settlePour(id: string) {
  settled.add(id);
  removeSavedDrink(id);
  changed();
}
/** True the first time only. */
export const tellOnce = (id: string) => !told.has(id) && Boolean(told.add(id));

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useLivePour(id: string): LivePour | null {
  return useSyncExternalStore(subscribe, () => pours.get(id) ?? null, () => null);
}

type Accepted = { ok: true; id: string } | { ok: false; code: string };
interface Sent {
  order: LastOrder;
  answer: Promise<Accepted>;
}
let onItsWay: Sent[] = [];
/** The order the server has not answered yet, if there is one. */
export const orderOnItsWay = () => onItsWay.at(0);

/**
 * Sends an order. Resolves as soon as the server has accepted it, with the
 * drink's id, or with the reason it did not. Everything after that is read
 * through `useLivePour`.
 */
export function startLivePour(locale: Locale, order: LastOrder): Promise<Accepted> {
  // Whoever sends the same again while the first is on its way gets the first one's answer.
  const same = onItsWay.find((sent) => JSON.stringify(sent.order) === JSON.stringify(order));
  if (same) return same.answer;
  const answer = send(locale, order).finally(() => {
    onItsWay = onItsWay.filter((sent) => sent.answer !== answer);
  });
  onItsWay = [...onItsWay, { order, answer }];
  return answer;
}

function send(locale: Locale, order: LastOrder): Promise<Accepted> {
  return new Promise((resolve) => {
    let id: string | null = null;
    void streamPourDrink(
      { ...order, locale },
      {
        // The server holds the pour from here on. Its key is kept at once, so a dropped
        // connection or a locked phone only delays the drink instead of losing it.
        onAccepted: (pour) => {
          id = pour.id;
          rememberEditToken(pour.id, pour.editToken);
          saveDrink({ ...pour, name: { cn: "", en: "" }, createdAt: new Date().toISOString(), mood: order.mood });
          keepOrder(order);
          // A new order takes the place of the ones that failed.
          for (const { id: failed } of failures) settled.add(failed);
          pours.set(pour.id, { order, partial: EMPTY_PARTIAL, stage: null, status: "pouring" });
          changed();
          resolve({ ok: true, id: pour.id });
        },
        onStage: (stage) => {
          if (id) update(id, { stage });
        },
        onPartial: (partial) => {
          const pour = id && pours.get(id);
          if (id && pour) update(id, { partial: applyPartial(pour.partial, partial) });
        },
      },
    ).then((result) => {
      if (result.ok) {
        const { drink, editToken } = result.data;
        stashPouredDrink(drink, editToken);
        saveDrink({ id: drink.id, editToken, name: drink.recipe.name, createdAt: new Date().toISOString(), mood: drink.mood });
        keepOrder(order);
        update(drink.id, { status: "done" });
        resolve({ ok: true, id: drink.id });
      } else if (id && result.accepted) {
        update(id, { status: "lost" });
      } else if (id) {
        // The server gave up on this pour; drop the placeholder it left in the list.
        removeSavedDrink(id);
        update(id, { status: "failed" });
      } else {
        resolve({ ok: false, code: result.code });
      }
    });
  });
}

/** The order is on its way: it becomes the last order, and the draft has done its job. */
function keepOrder(order: LastOrder) {
  saveLastOrder(order);
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Without storage there was no draft either.
  }
}
