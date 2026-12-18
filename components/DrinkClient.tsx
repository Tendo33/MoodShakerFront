"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, Camera, EyeOff, Globe, Loader2, RotateCcw, Share, X } from "lucide-react";
import { Button } from "@/components/action-button";
import { BackupPanel } from "@/components/BackupPanel";
import { DrinkSheet } from "@/components/DrinkSheet";
import { EmptyState, type Suggestion } from "@/components/EmptyState";
import { PourProgress } from "@/components/PourProgress";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { toastManager } from "@/components/ui/toast";
import {
  callApi,
  ensureDrinkImageRequest,
  getSessionEditToken,
  hasInflightDrinkImage,
  peekPouredDrink,
  removeSavedDrink,
  saveDrink,
  updateStashedDrink,
  useSavedDrinks,
} from "@/lib/client";
import type { DrinkView } from "@/lib/db/drinks";
import type { Dictionary } from "@/lib/dictionaries";
import { localize } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { moodColor } from "@/lib/moods";
import { DUR, EASE_IN, EASE_OUT, SHAKER_REST, SHAKER_SOFT, SHAKER_TRANSITION, iconSwap, notice } from "@/lib/motion";

type Labels = Pick<Dictionary, "drink" | "recipe" | "vocab" | "backup" | "guided" | "bar" | "detail">;
type Phase = "loading" | "pouring" | "pourFailed" | "missing" | "failed" | "ready";

/** How often a pour still being made is asked about. The read limit is 60 a minute. */
const POUR_POLL_MS = 4_000;
type ImageState = "idle" | "pending" | "failed";
type BusyState = "publish" | "withdraw" | "share" | null;

/** A private drink, opened with the editToken this browser saved in POST body only. */
export function DrinkClient({
  id,
  locale,
  dict,
  suggestions,
  stamp,
  moodLabels,
}: {
  id: string;
  locale: Locale;
  dict: Labels;
  suggestions: Suggestion[];
  stamp: string;
  moodLabels: Record<Mood, string>;
}) {
  const t = dict.drink;
  const savedDrinks = useSavedDrinks();
  const [stashed] = useState(() => peekPouredDrink(id));
  const token =
    savedDrinks?.find((item) => item.id === id)?.editToken ??
    stashed?.editToken ??
    getSessionEditToken(id);
  const savedEntry = savedDrinks?.find((item) => item.id === id) ?? null;
  const savedMood = savedEntry?.mood ?? stashed?.drink.mood ?? null;

  const [fetchPhase, setFetchPhase] = useState<Phase>(() => (stashed ? "ready" : "loading"));
  const [attempt, setAttempt] = useState(0);
  const [drink, setDrink] = useState<DrinkView | null>(() => stashed?.drink ?? null);
  const [imageState, setImageState] = useState<ImageState>(() =>
    stashed && !stashed.drink.imageUrl && hasInflightDrinkImage(id) ? "pending" : "idle",
  );
  const [busy, setBusy] = useState<BusyState>(null);
  const [flash, setFlash] = useState<BusyState>(null);
  const [actionError, setActionError] = useState(false);
  const [card, setCard] = useState<{ url: string; blob: Blob; filename: string; title: string } | null>(null);
  const reduce = useReducedMotion();

  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const mountedRef = useRef(true);
  const imageInFlightRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const focusTitle = useCallback((node: HTMLElement | null) => {
    if (!node || document.activeElement !== document.body) return;
    node.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }, []);

  useEffect(() => () => { if (card) URL.revokeObjectURL(card.url); }, [card]);
  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), 1600);
    return () => window.clearTimeout(timer);
  }, [flash]);

  const phase: Phase =
    drink !== null
      ? "ready"
      : fetchPhase === "pourFailed"
        ? "pourFailed"
        : savedDrinks === null && token === null
        ? "loading"
        : token === null
          ? "missing"
          : fetchPhase;

  const requestImage = useCallback(
    async ({ forceNew = false }: { forceNew?: boolean } = {}) => {
      if (!token || imageInFlightRef.current) return;
      imageInFlightRef.current = true;
      setImageState("pending");
      try {
        const result = await ensureDrinkImageRequest(id, token, { forceNew });
        if (!mountedRef.current) return;
        if (result.ok) {
          setDrink(result.data);
          setImageState("idle");
        } else {
          setImageState("failed");
        }
      } finally {
        imageInFlightRef.current = false;
      }
    },
    [id, token],
  );

  useEffect(() => {
    if (!token) return;
    let live = true;

    // Fresh cross-route handoff from Questionnaire: skip redundant POST /api/drinks/[id]
    // and attach straight to the pre-triggered image request.
    if (attempt === 0 && stashed && stashed.drink.id === id) {
      if (!stashed.drink.imageUrl) {
        if (hasInflightDrinkImage(id)) {
          void requestImage();
        } else {
          const triedKey = `moodshaker:image-tried:${id}`;
          let alreadyTried = false;
          try {
            alreadyTried = Boolean(sessionStorage.getItem(triedKey));
            if (!alreadyTried) sessionStorage.setItem(triedKey, "1");
          } catch {
            alreadyTried = false;
          }
          if (!alreadyTried) void requestImage();
        }
      }
      return () => { live = false; };
    }

    let poll: number | null = null;
    void callApi<DrinkView>(`/api/drinks/${id}`, { editToken: token }).then((result) => {
      if (!live) return;
      if (!result.ok) {
        if (result.code === "POUR_PENDING") {
          // Still being made on the server. Ask again shortly; the drink lands under this id.
          setFetchPhase("pouring");
          poll = window.setTimeout(() => setAttempt((n) => n + 1), POUR_POLL_MS);
          return;
        }
        if (result.code === "POUR_FAILED") {
          setFetchPhase("pourFailed");
          removeSavedDrink(id);
          return;
        }
        setFetchPhase(result.code === "NOT_FOUND" ? "missing" : "failed");
        return;
      }
      updateStashedDrink(result.data);
      setDrink(result.data);
      setFetchPhase("ready");
      if (result.data.imageUrl) return;
      if (hasInflightDrinkImage(id)) {
        void requestImage();
        return;
      }
      const triedKey = `moodshaker:image-tried:${id}`;
      try {
        if (sessionStorage.getItem(triedKey)) return;
        sessionStorage.setItem(triedKey, "1");
      } catch {
        return;
      }
      void requestImage();
    });
    return () => {
      live = false;
      if (poll !== null) window.clearTimeout(poll);
    };
  }, [id, token, attempt, requestImage, stashed]);

  // A pour saved before it had a name gets its name once the drink is in. A backup import
  // fills a missing name with the id (lib/backup.ts), so that counts as unnamed too.
  useEffect(() => {
    if (!drink || !savedEntry) return;
    const unnamed = !savedEntry.name.en || savedEntry.name.en === savedEntry.id;
    if (!unnamed) return;
    saveDrink({ ...savedEntry, name: drink.recipe.name });
  }, [drink, savedEntry]);

  async function togglePublish() {
    if (!token || !drink) return;
    const publishing = !drink.published;
    setBusy(publishing ? "publish" : "withdraw");
    setActionError(false);
    const result = await callApi<DrinkView>(
      `/api/drinks/${id}/publish`,
      { editToken: token },
      publishing ? "POST" : "DELETE",
    );
    if (result.ok) {
      updateStashedDrink(result.data);
      setDrink(result.data);
      setFlash(publishing ? "publish" : "withdraw");
      toastManager.add({ title: publishing ? t.published : t.withdrawn, type: "success" });
    } else setActionError(true);
    setBusy(null);
  }

  async function previewCard(recipeName: string) {
    if (!drink) return;
    setBusy("share");
    setActionError(false);
    try {
      const { renderShareCard } = await import("@/lib/share-card");
      const publicUrl =
        drink.published && drink.slug ? `${window.location.host}${localizePath(`/cocktail/${drink.slug}`, locale)}` : null;
      const blob = await renderShareCard(localize(drink.recipe, locale), drink.imageUrl, drink.mood, dict, publicUrl);
      setCard({ url: URL.createObjectURL(blob), blob, filename: `moodshaker-${drink.slug ?? drink.id}.png`, title: recipeName });
      setShareOpen(true);
    } catch {
      setActionError(true);
    }
    setBusy(null);
  }

  async function saveCard() {
    if (!card) return;
    try {
      const { deliverCard } = await import("@/lib/share-card");
      const delivered = await deliverCard(card.blob, card.filename, card.title);
      if (delivered) {
        setFlash("share");
        toastManager.add({ title: t.shared, type: "success" });
        setShareOpen(false);
      }
    } catch {
      setActionError(true);
    }
  }

  const screenExit = { opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } };
  const fieldColor = drink ? moodColor(drink.mood) : savedMood ? moodColor(savedMood) : "#f4f4f5";
  const recipe = drink ? localize(drink.recipe, locale) : null;
  const canPublish = drink ? drink.published || Boolean(drink.imageUrl) : false;

  const skeletonPulse = "motion-safe:[animation:skeleton-pulse_var(--dur-ambient)_var(--ease-in-out)_infinite]";

  return (
    <>
      <div className="bg-canvas">
        <AnimatePresence mode="wait" initial={false}>
          {phase === "loading" || phase === "pouring" ? (
            <motion.div key="loading" exit={screenExit} role="status" aria-live="polite">
              {phase === "pouring" && (
                <div className="sheet flex flex-col gap-3 pt-10 lg:pt-14">
                  <p className="font-sans text-[0.9375rem] font-semibold text-ink">{t.pouring}</p>
                  <PourProgress seconds={40} className="max-w-sm" />
                </div>
              )}
              <div className="sheet grid gap-10 py-10 opacity-100 motion-safe:opacity-0 motion-safe:[animation:skeleton-in_var(--dur-feedback)_var(--ease-out)_200ms_forwards] lg:grid-cols-12 lg:gap-14 lg:py-14">
                <div
                  className="studio-plinth aspect-[4/4.7] w-full rounded-[24px] lg:col-span-5 lg:aspect-[4/4.9]"
                  style={{ "--plinth-mood": fieldColor } as CSSProperties}
                />
                <div className="flex flex-col gap-4 lg:col-span-7">
                  <div className={`h-4 w-28 rounded-full bg-surface ${skeletonPulse}`} />
                  <div className={`h-12 w-2/3 rounded-2xl bg-surface ${skeletonPulse}`} />
                  <div className={`mt-2 h-5 w-full rounded-full bg-surface ${skeletonPulse}`} />
                  <div className={`h-5 w-4/5 rounded-full bg-surface ${skeletonPulse}`} />
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {[0, 1, 2, 3].map((tile) => (
                      <div key={tile} className="rounded-[18px] bg-surface p-4">
                        <div className={`h-3 w-1/3 rounded-full bg-desk ${skeletonPulse}`} />
                        <div className={`mt-2.5 h-5 w-2/3 rounded-full bg-desk ${skeletonPulse}`} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              {phase === "loading" && <span className="sr-only">{t.loading}</span>}
            </motion.div>
          ) : phase === "missing" || phase === "failed" || !drink || !recipe ? (
            <motion.div
              key={phase}
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={screenExit}
              transition={{ duration: DUR.feedback, ease: EASE_OUT }}
            >
              <EmptyState
                title={
                  phase === "pourFailed" ? t.pourFailedTitle : phase === "failed" ? t.loadFailedTitle : t.missingTitle
                }
                body={phase === "pourFailed" ? t.pourFailedBody : phase === "failed" ? undefined : t.missingBody}
                suggestionsTitle={t.fromMenu}
                suggestions={suggestions}
              >
                {phase === "failed" && (
                  <Button variant="secondary" onClick={() => { setFetchPhase("loading"); setAttempt((n) => n + 1); }}>
                    {t.retry}
                  </Button>
                )}
                <Button render={<Link href={localizePath("/questions", locale)} />}>
                  <span>{t.again}</span>
                  <ArrowRight className="size-4 arrow" strokeWidth={1.75} aria-hidden />
                </Button>
                {phase === "missing" && (
                  <div className="mt-5 w-full rounded-[20px] bg-white p-5 shadow-xs">
                    <BackupPanel labels={dict.backup} mode="import" />
                  </div>
                )}
              </EmptyState>
            </motion.div>
          ) : (
            <motion.div
              key="ready"
              ref={focusTitle}
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: DUR.feedback, ease: EASE_OUT }}
            >
              <DrinkSheet
                locale={locale}
                recipe={recipe}
                mood={drink.mood}
                imageUrl={drink.imageUrl}
                dict={dict}
                stamp={stamp}
                moodLabel={drink.mood ? moodLabels[drink.mood] : null}
                ticketKey={drink.slug ?? drink.id}
                note={drink.closestStrong ? dict.drink.closestStrong : undefined}
                develop
                photoFallback={
                  <AnimatePresence initial={false}>
                    {!drink.imageUrl && (
                      <motion.div
                        key="shadow-shaker"
                        className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center"
                        exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                      >
                        <motion.img
                          src="/stages/shaker.webp"
                          alt=""
                          className="specimen w-[44%] max-w-[15rem] opacity-85"
                          animate={imageState === "pending" && !reduce ? SHAKER_SOFT : SHAKER_REST}
                          transition={imageState === "pending" && !reduce ? SHAKER_TRANSITION : { duration: DUR.feedback }}
                        />
                        <div className="mt-6 min-h-[5.5rem] w-full max-w-[20rem]">
                          <AnimatePresence mode="wait" initial={false}>
                            {imageState === "pending" ? (
                              <motion.div key="pending" {...notice()} role="status">
                                <p className="text-small font-medium text-ink">{t.imagePending}</p>
                                <PourProgress seconds={30} className="mt-3.5" />
                              </motion.div>
                            ) : (
                              <motion.div key={imageState} {...notice()} className="flex flex-col items-center gap-3.5">
                                {imageState === "failed" && <p role="alert" className="text-small font-medium text-destructive">{t.imageFailed}</p>}
                                <Button variant="secondary" size="lg" onClick={() => void requestImage({ forceNew: true })}>
                                  <Camera className="size-4 text-note" strokeWidth={1.75} aria-hidden />
                                  {imageState === "failed" ? t.retryImage : t.takePhoto}
                                </Button>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                }
                actions={
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Button
                        variant={!drink.published && canPublish ? "secondary" : "default"}
                        size="lg"
                        disabled={busy !== null && busy !== "share"}
                        aria-busy={busy === "share"}
                        onClick={() => { if (busy === null) void previewCard(recipe.name); }}
                      >
                        <Busy
                          state={busy === "share" ? "busy" : flash === "share" ? "done" : null}
                          idleIcon={<Share className="size-3.5" strokeWidth={1.75} aria-hidden />}
                        />
                        {busy === "share" ? t.sharing : t.share}
                      </Button>
                      <Button
                        variant={!drink.published && canPublish ? "default" : "secondary"}
                        size="lg"
                        disabled={!canPublish || (busy !== null && busy !== "publish" && busy !== "withdraw")}
                        aria-busy={busy === "publish" || busy === "withdraw"}
                        aria-describedby={canPublish ? undefined : "publish-hint"}
                        onClick={() => {
                          if (busy !== null) return;
                          if (drink.published) {
                            setWithdrawOpen(true);
                            return;
                          }
                          void togglePublish();
                        }}
                      >
                        <Busy
                          state={busy === "publish" || busy === "withdraw" ? "busy" : flash === "publish" || flash === "withdraw" ? "done" : null}
                          idleIcon={
                            drink.published ? (
                              <EyeOff className="size-3.5" strokeWidth={1.75} aria-hidden />
                            ) : (
                              <Globe className="size-3.5" strokeWidth={1.75} aria-hidden />
                            )
                          }
                        />
                        {busy === "publish"
                          ? t.publishing
                          : busy === "withdraw"
                            ? t.withdrawing
                            : drink.published
                              ? t.withdraw
                              : t.publish}
                      </Button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-note">
                      {drink.imageUrl && (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 py-1 font-medium text-note transition-colors hover:text-ink disabled:opacity-35"
                          disabled={imageState === "pending"}
                          onClick={() => { if (imageState !== "pending") void requestImage({ forceNew: true }); }}
                        >
                          <RotateCcw className="size-3" strokeWidth={1.75} aria-hidden />
                          <span>{imageState === "pending" ? t.imagePending : imageState === "failed" ? t.retryImage : t.retakePhoto}</span>
                        </button>
                      )}
                      <Link
                        href={`${localizePath("/questions", locale)}?again=1`}
                        className="group/link inline-flex items-center gap-1 py-1 font-medium text-note transition-colors hover:text-ink"
                      >
                        <span>{t.again}</span>
                        <ArrowRight className="size-3 arrow" strokeWidth={1.75} aria-hidden />
                      </Link>
                    </div>

                    <p role="status" className="sr-only">
                      {flash === "share" ? t.shared : flash === "publish" ? t.published : flash === "withdraw" ? t.withdrawn : ""}
                    </p>

                    <AnimatePresence initial={false}>
                      {!canPublish && <motion.p key="hint" id="publish-hint" {...notice()} className="mt-3.5 text-small text-note">{t.publishNeedsPhoto}</motion.p>}
                      {drink.imageUrl && imageState === "failed" && (
                        <motion.p key="retake-failed" role="alert" {...notice()} className="mt-3.5 rounded-[14px] border border-destructive/25 bg-destructive/[0.06] px-4 py-2.5 text-small text-ink">
                          {t.imageFailed}
                        </motion.p>
                      )}
                      {drink.published && drink.slug && (
                        <motion.p key="published" {...notice()} className="mt-3.5 inline-flex flex-wrap items-center gap-2 rounded-full bg-surface px-4 py-2 text-xs font-medium text-ink">
                          <span aria-hidden className="size-2 rounded-full bg-success" />
                          <span>{t.publishedNote}</span>
                          <Link href={localizePath(`/cocktail/${drink.slug}`, locale)} className="link font-semibold">{t.viewPublic}</Link>
                        </motion.p>
                      )}
                      {actionError && (
                        <motion.div
                          key="error"
                          {...notice()}
                          role="alert"
                          className="mt-3.5 flex items-center justify-between gap-3 rounded-[14px] border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-small text-ink"
                        >
                          <span>{t.actionFailed}</span>
                          <button
                            type="button"
                            onClick={() => setActionError(false)}
                            aria-label={dict.bar.close}
                            className="grid size-6 shrink-0 place-items-center text-note transition-colors hover:text-ink"
                          >
                            <X className="size-3.5" strokeWidth={1.75} />
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                }
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Dialog open={withdrawOpen} onOpenChange={setWithdrawOpen}>
        <DialogPopup
          bottomStickOnMobile
          className="max-w-[26rem] overflow-hidden rounded-[24px] border border-ink/[0.08] bg-white p-6 text-ink shadow-2xl"
        >
          <DialogHeader className="p-0">
            <DialogTitle className="font-editorial text-[1.375rem] font-medium">{t.withdrawAsk}</DialogTitle>
            <DialogDescription className="text-small text-note">{t.withdrawNote}</DialogDescription>
          </DialogHeader>
          <DialogFooter variant="bare" className="mt-6 p-0">
            <Button variant="secondary" size="default" onClick={() => setWithdrawOpen(false)}>
              {t.withdrawKeep}
            </Button>
            <Button
              size="default"
              onClick={() => {
                setWithdrawOpen(false);
                void togglePublish();
              }}
            >
              {t.withdrawConfirm}
            </Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>

      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogPopup
          bottomStickOnMobile
          className="max-w-[28rem] overflow-hidden rounded-[24px] border border-ink/[0.08] bg-white p-6 text-ink shadow-2xl"
        >
          <DialogHeader className="p-0">
            <DialogTitle className="font-editorial text-[1.375rem] font-medium">{t.sharePreview}</DialogTitle>
            <DialogDescription className="text-small text-note">{t.shareHint}</DialogDescription>
          </DialogHeader>
          {card && (
            <motion.img
              key={card.url}
              src={card.url}
              alt=""
              width={1080}
              height={1350}
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: DUR.feedback, ease: EASE_OUT }}
              className="mx-auto mt-5 block h-auto max-h-[54svh] w-auto max-w-full rounded-[16px] border border-ink/[0.08] shadow-sm"
            />
          )}
          <DialogFooter variant="bare" className="mt-6 p-0">
            <Button variant="secondary" size="default" onClick={() => setShareOpen(false)}>
              {t.shareClose}
            </Button>
            <Button size="default" onClick={() => void saveCard()}>
              {t.shareSave}
            </Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </>
  );
}

function Busy({ state, idleIcon }: { state: "busy" | "done" | null; idleIcon: React.ReactNode }) {
  return (
    <span className="relative inline-flex size-3.5 shrink-0 items-center justify-center">
      <AnimatePresence initial={false} mode="wait">
        {state === "busy" ? (
          <motion.span key="busy" {...iconSwap()} className="absolute inset-0 flex items-center justify-center">
            <Loader2 aria-hidden className="size-3.5 animate-spin" />
          </motion.span>
        ) : state === "done" ? (
          <motion.span key="done" {...iconSwap()} className="absolute inset-0 flex items-center justify-center">
            <svg viewBox="0 0 10 10" aria-hidden className="size-3.5">
              <motion.path
                d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: DUR.feedback, ease: EASE_OUT }}
              />
            </svg>
          </motion.span>
        ) : (
          <motion.span key="idle" {...iconSwap()} className="absolute inset-0 flex items-center justify-center opacity-80">
            {idleIcon}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
