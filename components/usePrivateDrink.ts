"use client";

import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import { glassReady } from "@/components/Glass";
import {
  callApi,
  ensureDrinkImageRequest,
  getSessionEditToken,
  peekPouredDrink,
  removeSavedDrink,
  saveDrink,
  updateStashedDrink,
  type ImageAsk,
  useSavedDrinks,
} from "@/lib/client";
import type { DrinkView } from "@/lib/db/drinks";
import { useLivePour } from "@/lib/live-pour";

/** How often a pour still being made is asked about. The read limit is 60 a minute. */
const POUR_POLL_MS = 4_000;

type Answer = "asking" | "pending" | "pourFailed" | "missing" | "failed";
export type PrivatePhase = "loading" | "live" | "waiting" | "pourFailed" | "missing" | "failed" | "ready";
export type PhotoState = "idle" | "pending" | "failed";

/** The page asks for its first photograph once per tab. After that it only waits for one in progress, and a click asks again. */
function firstPhotoAsk(id: string): boolean {
  const key = `moodshaker:image-tried:${id}`;
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
    return true;
  } catch {
    return false;
  }
}

/**
 * A private drink from the moment it is ordered: read live while this tab holds
 * the stream, asked for while the server is still pouring, then the drink and
 * its photograph. The key travels in POST bodies only.
 */
export function usePrivateDrink(id: string) {
  const saved = useSavedDrinks();
  const live = useLivePour(id);
  const entry = saved?.find((item) => item.id === id) ?? null;
  const stashed = peekPouredDrink(id);
  const token = entry?.editToken ?? stashed?.editToken ?? getSessionEditToken(id);

  const [fetched, setDrink] = useState<DrinkView | null>(null);
  const drink = fetched ?? stashed?.drink ?? null;
  const [answer, setAnswer] = useState<Answer>("asking");
  const [attempt, setAttempt] = useState(0);
  const [photo, setPhoto] = useState<PhotoState>("idle");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const phase: PrivatePhase = drink
    ? "ready"
    : live?.status === "pouring"
      ? "live"
      : live?.status === "failed" || answer === "pourFailed"
        ? "pourFailed"
        : token === null
          ? saved === null
            ? "loading"
            : "missing"
          : answer === "pending" || live?.status === "lost"
            ? "waiting"
            : answer === "asking"
              ? "loading"
              : answer;

  const askServer = Boolean(token) && !drink && live?.status !== "pouring" && live?.status !== "failed" && live?.status !== "done";
  useEffect(() => {
    if (!askServer) return;
    let current = true;
    let poll: number | undefined;
    void callApi<DrinkView>(`/api/drinks/${id}`, { editToken: token }).then((result) => {
      if (!current) return;
      if (result.ok) {
        setDrink(result.data);
      } else if (result.code === "POUR_PENDING") {
        setAnswer("pending");
        poll = window.setTimeout(() => setAttempt((n) => n + 1), POUR_POLL_MS);
      } else if (result.code === "POUR_FAILED") {
        setAnswer("pourFailed");
        removeSavedDrink(id);
      } else {
        setAnswer(result.code === "NOT_FOUND" ? "missing" : "failed");
      }
    });
    return () => {
      current = false;
      window.clearTimeout(poll);
    };
  }, [askServer, id, token, attempt]);

  const picture = drink?.imageUrl ?? null;
  const takePhoto = useCallback(
    async (ask: ImageAsk) => {
      if (!token) return;
      setPhoto("pending");
      const result = await ensureDrinkImageRequest(id, token, ask, picture);
      // What stands there now stays until the new picture can take its place in one go.
      if (result.ok && result.data.imageUrl) await glassReady(result.data.imageUrl);
      if (!mounted.current) return;
      startTransition(() => {
        if (result.ok) setDrink(result.data);
        setPhoto(result.ok ? "idle" : "failed");
      });
    },
    [id, token, picture],
  );

  const needsPhoto = drink !== null && !drink.imageUrl;
  useEffect(() => {
    if (!needsPhoto || !token) return;
    // The server started the first photograph with the pour; this joins it.
    const timer = window.setTimeout(() => {
      void takePhoto(firstPhotoAsk(id) ? "first" : "watch");
    });
    return () => window.clearTimeout(timer);
  }, [needsPhoto, token, id, takePhoto]);

  // A pour saved before it had a name gets its name once the drink is in. A backup import
  // fills a missing name with the id (lib/backup.ts), so that counts as unnamed too.
  useEffect(() => {
    if (drink && entry && (!entry.name.en || entry.name.en === entry.id)) saveDrink({ ...entry, name: drink.recipe.name });
  }, [drink, entry]);

  return {
    phase,
    drink,
    live,
    token,
    mood: drink?.mood ?? live?.order.mood ?? entry?.mood ?? null,
    photo,
    takePhoto,
    replaceDrink: useCallback((next: DrinkView) => {
      updateStashedDrink(next);
      setDrink(next);
    }, []),
    askAgain: useCallback(() => {
      setAnswer("asking");
      setAttempt((n) => n + 1);
    }, []),
  };
}
