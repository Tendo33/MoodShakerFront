"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState, type HTMLAttributes } from "react";
import { DrinkSheet } from "@/components/DrinkSheet";
import { EmptyState, type Suggestion } from "@/components/EmptyState";
import { callApi, useSavedDrinks } from "@/lib/client";
import type { DrinkView } from "@/lib/db/drinks";
import type { Dictionary } from "@/lib/dictionaries";
import { localize } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { moodColor } from "@/lib/moods";
import { deliverCard, renderShareCard } from "@/lib/share-card";
import { Button } from "@/components/action-button";
import { Alert, AlertDescription } from "@/components/coss/alert";
import { BackupPanel } from "@/components/BackupPanel";
import { PourProgress } from "@/components/PourProgress";
import { Skeleton } from "@/components/coss/skeleton";
import { Spinner } from "@/components/coss/spinner";
import { DUR, EASE_IN, EASE_OUT, SHAKER_REST, SHAKER_SOFT, SHAKER_TRANSITION, notice } from "@/lib/motion";

type Labels = Pick<Dictionary, "drink" | "recipe" | "vocab" | "backup">;
type Phase = "loading" | "missing" | "failed" | "ready";
type ImageState = "idle" | "pending" | "failed";
type Busy = "publish" | "withdraw" | "share" | null;

/** A private drink, opened with the token this browser saved when it was poured. */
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
  /** Drinks from the menu, offered when this one cannot be opened. */
  suggestions: Suggestion[];
  stamp: string;
  moodLabels: Record<Mood, string>;
}) {
  const t = dict.drink;
  const savedDrinks = useSavedDrinks();
  const token = savedDrinks?.find((item) => item.id === id)?.editToken ?? null;
  const savedMood = savedDrinks?.find((item) => item.id === id)?.mood ?? null;

  const [fetchPhase, setFetchPhase] = useState<Phase>("loading");
  const [attempt, setAttempt] = useState(0);
  const [drink, setDrink] = useState<DrinkView | null>(null);
  const [imageState, setImageState] = useState<ImageState>("idle");
  const [busy, setBusy] = useState<Busy>(null);
  // A short confirmation on the button that completed: "Saved", "Listed".
  const [flash, setFlash] = useState<Busy>(null);
  const [actionError, setActionError] = useState(false);
  const reduce = useReducedMotion();

  // The photograph replaces the shadow shaker. Keep the shaker until the print
  // has come up, then let it go, so the field is never empty in between.
  const [handing, setHanding] = useState(false);
  const handingTimer = useRef<number | null>(null);
  const hadImage = useRef(false);
  const withdrawDialog = useRef<HTMLDialogElement>(null);
  const shareDialog = useRef<HTMLDialogElement>(null);
  const withdrawTitleId = useId();
  const shareTitleId = useId();
  // The menu card, drawn once and shown before it is saved or sent.
  const [card, setCard] = useState<{ url: string; blob: Blob; filename: string; title: string } | null>(null);
  // When the sheet replaces the skeleton, the heading takes focus so the arrival is
  // announced once and keyboard users start there. Only if nothing else holds focus:
  // a guest who has already moved on is never pulled back. A stable callback, so it
  // runs when the screen mounts and not on every render.
  const focusTitle = useCallback((node: HTMLElement | null) => {
    if (!node || document.activeElement !== document.body) return;
    node.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }, []);
  useEffect(() => () => window.clearTimeout(handingTimer.current ?? undefined), []);
  useEffect(() => () => {
    if (card) URL.revokeObjectURL(card.url);
  }, [card]);

  // "Saved" holds long enough to be read, then the button returns to its label.
  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), 1600);
    return () => window.clearTimeout(timer);
  }, [flash]);

  // Until hydration we cannot know whether this browser holds the token.
  const phase: Phase = savedDrinks === null ? "loading" : token === null ? "missing" : fetchPhase;

  const requestImage = useCallback(async () => {
    if (!token) return;
    setImageState("pending");
    const result = await callApi<DrinkView>(`/api/drinks/${id}/image`, { editToken: token });
    if (result.ok) {
      const firstPhoto = !hadImage.current;
      hadImage.current = true;
      setDrink(result.data);
      setImageState("idle");
      // The first print replaces the shadow shaker. A retake keeps the photo
      // that is already there until the new one arrives, so the shaker stays down.
      if (firstPhoto) {
        setHanding(true);
        window.clearTimeout(handingTimer.current ?? undefined);
        handingTimer.current = window.setTimeout(() => setHanding(false), 900);
      }
    } else {
      setImageState("failed");
    }
  }, [id, token]);

  useEffect(() => {
    if (!token) return;
    let live = true;

    void callApi<DrinkView>(`/api/drinks/${id}`, { editToken: token }).then((result) => {
      if (!live) return;
      if (!result.ok) {
        setFetchPhase(result.code === "NOT_FOUND" ? "missing" : "failed");
        return;
      }
      setDrink(result.data);
      setFetchPhase("ready");
      hadImage.current = Boolean(result.data.imageUrl);

      // One automatic attempt per tab; after that the guest decides.
      const triedKey = `moodshaker:image-tried:${id}`;
      if (result.data.imageUrl) return;
      try {
        if (sessionStorage.getItem(triedKey)) return;
        sessionStorage.setItem(triedKey, "1");
      } catch {
        // Without session storage the attempt cannot be remembered; the guest asks by hand.
        return;
      }
      void requestImage();
    });

    return () => {
      live = false;
    };
  }, [id, token, attempt, requestImage]);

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
      setDrink(result.data);
      setFlash(publishing ? "publish" : "withdraw");
    } else setActionError(true);
    setBusy(null);
  }

  async function previewCard(recipeName: string) {
    if (!drink) return;
    setBusy("share");
    setActionError(false);
    try {
      const publicUrl =
        drink.published && drink.slug
          ? `${window.location.host}${localizePath(`/cocktail/${drink.slug}`, locale)}`
          : null;
      const blob = await renderShareCard(
        localize(drink.recipe, locale),
        drink.imageUrl,
        drink.mood,
        dict,
        publicUrl,
      );
      // The card is shown before it is saved: a guest can see what they are sending.
      setCard({
        url: URL.createObjectURL(blob),
        blob,
        filename: `moodshaker-${drink.slug ?? drink.id}.png`,
        title: recipeName,
      });
      shareDialog.current?.showModal();
    } catch {
      setActionError(true);
    }
    setBusy(null);
  }

  async function saveCard() {
    if (!card) return;
    try {
      await deliverCard(card.blob, card.filename, card.title);
      setFlash("share");
    } catch {
      setActionError(true);
    }
    shareDialog.current?.close();
  }

  // The page hands one screen over to the next: the screen that goes lets go on
  // `exit`, and the next mounts into the same field rather than replacing it in
  // the same frame. The field colour lives outside the handover, so a private
  // drink keeps the mood it was poured for all the way through.
  const screenExit = { opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } };
  // The loading screen and the drink both stand on the mood the drink was poured
  // for. The field is outside the handover, so it never blinks to paper between
  // the two screens; a dead end stays on the paper.
  const fieldColor =
    phase === "missing" || phase === "failed"
      ? undefined
      : drink
        ? moodColor(drink.mood)
        : savedMood
          ? moodColor(savedMood)
          : undefined;
  let screen: React.ReactNode;

  if (phase === "loading") {
    screen = (
      // The same field and the same grid as the page that follows, in the mood's
      // colour when this browser poured the drink: arriving from the questionnaire,
      // the colour never changes and the recipe settles into the outline.
      <motion.div key="loading" exit={screenExit} role="status" aria-live="polite">
        <div className="bg-bone">
        <div className="sheet grid gap-x-12 gap-y-6 py-8 opacity-100 motion-safe:opacity-0 motion-safe:[animation:skeleton-in_var(--dur-feedback)_var(--ease-out)_200ms_forwards] lg:grid-cols-[22rem_minmax(0,1fr)] lg:py-12">
          <div
            className="order-2 aspect-[4/3] w-full lg:order-none lg:aspect-[4/5]"
            style={{ backgroundColor: fieldColor }}
          />
          <div className="order-1 flex flex-col gap-4 lg:order-none">
            <Skeleton className="h-12 w-2/3 rounded-none" />
            <Skeleton className="h-4 w-1/4 rounded-none [animation-delay:80ms]" />
            <Skeleton className="mt-5 h-5 w-full rounded-none [animation-delay:160ms]" />
            <Skeleton className="h-5 w-5/6 rounded-none [animation-delay:240ms]" />
            {/* The ticket's outline, so the recipe settles into it instead of shifting the page. */}
            <div className="ticket mt-5 pb-6">
              <div className="border-b border-ink/15 pb-2">
                <Skeleton className="h-5 w-1/4 rounded-none bg-bone/70" />
              </div>
              <div className="mt-3 space-y-2">
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="flex items-baseline justify-between gap-6">
                    <Skeleton className="h-3 w-1/4 rounded-none bg-bone/70" />
                    <Skeleton className="h-4 w-1/5 rounded-none bg-bone/70" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        </div>
        <span className="sr-only">{t.loading}</span>
      </motion.div>
    );
    // Every phase returns a fragment whose first child is the Handover, so React
    // keeps that element (and its AnimatePresence) mounted across the change and
    // the screen that leaves can play its exit before the next one mounts.
    return (
      <>
        <Handover field={fieldColor}>{screen}</Handover>
      </>
    );
  } else if (phase === "missing" || phase === "failed" || !drink) {
    screen = (
      <motion.div key={phase} exit={screenExit}>
        <EmptyState
          title={phase === "failed" ? t.loadFailedTitle : t.missingTitle}
          body={phase === "failed" ? undefined : t.missingBody}
          suggestionsTitle={t.fromMenu}
          suggestions={suggestions}
        >
          {phase === "failed" && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setFetchPhase("loading");
                setAttempt((n) => n + 1);
              }}
            >
              {t.retry}
            </Button>
          )}
          <Button render={<Link href={localizePath("/questions", locale)} />}>
            {t.again} <span aria-hidden>→</span>
          </Button>
          {phase === "missing" && (
            <div className="mt-6 w-full">
              <BackupPanel labels={dict.backup} mode="import" />
            </div>
          )}
        </EmptyState>
      </motion.div>
    );
    return (
      <>
        <Handover field={fieldColor}>{screen}</Handover>
      </>
    );
  }

  const recipe = localize(drink.recipe, locale);

  // No photograph yet: the same shaker that waits on the questionnaire, with the
  // work and its clock under it. Three states, each said plainly: photographing,
  // the attempt failed, or not asked yet. The block keeps its height so the
  // shaker never jumps between them.
  const photoFallback = (
    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
      <motion.img
        src="/stages/shaker.webp"
        alt=""
        className="specimen w-[46%] max-w-[19rem] opacity-70"
        animate={imageState === "pending" && !reduce ? SHAKER_SOFT : SHAKER_REST}
        transition={imageState === "pending" && !reduce ? SHAKER_TRANSITION : { duration: DUR.feedback }}
      />
      <div className="mt-8 min-h-[6rem] w-full max-w-[21rem]">
        <AnimatePresence mode="wait" initial={false}>
          {imageState === "pending" ? (
            <motion.div key="pending" {...notice()} role="status">
              <p className="text-lead">{t.imagePending}</p>
              <PourProgress seconds={30} className="mt-4" />
            </motion.div>
          ) : imageState === "failed" ? (
            <motion.div key="failed" {...notice()} className="flex flex-col items-center gap-4">
              <p className="text-lead">{t.imageFailed}</p>
              <Button type="button" variant="secondary" onClick={() => void requestImage()}>
                {t.retryImage}
              </Button>
            </motion.div>
          ) : (
            <motion.div key="idle" {...notice()} className="flex flex-col items-center gap-4">
              <Button type="button" variant="secondary" onClick={() => void requestImage()}>
                {t.takePhoto}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );

  // Only photographed drinks go on the menu; one already there can always come off.
  const canPublish = drink.published || Boolean(drink.imageUrl);

  const actions = (
    <div>
      {/* One primary: the next real action. Share is always available, so it stays
          quiet; publishing is primary only while it is the thing being asked for.
          The labels never change while work runs — a fixed slot beside the label
          carries the spinner, then the check — so the row never reflows and the
          guest keeps the button they pressed. */}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant={!drink.published && canPublish ? "secondary" : undefined}
          disabled={busy !== null && busy !== "share"}
          aria-busy={busy === "share"}
          onClick={() => {
            if (busy === null) void previewCard(recipe.name);
          }}
        >
          <Busy state={busy === "share" ? "busy" : flash === "share" ? "done" : null} />
          {t.share}
        </Button>
        <Button
          type="button"
          variant={!drink.published && canPublish ? undefined : "secondary"}
          className={
            !drink.published && !canPublish
              ? "disabled:border-ink/10 disabled:bg-ink/[0.06] disabled:text-ink/40 disabled:opacity-100"
              : undefined
          }
          disabled={!canPublish || (busy !== null && busy !== "publish" && busy !== "withdraw")}
          aria-busy={busy === "publish" || busy === "withdraw"}
          aria-describedby={canPublish ? undefined : "publish-hint"}
          onClick={() => {
            if (busy !== null) return;
            if (drink.published) {
              withdrawDialog.current?.showModal();
              return;
            }
            void togglePublish();
          }}
        >
          <Busy
            state={
              busy === "publish" || busy === "withdraw"
                ? "busy"
                : flash === "publish" || flash === "withdraw"
                  ? "done"
                  : null
            }
          />
          {drink.published ? t.withdraw : t.publish}
        </Button>
        {drink.imageUrl && (
          <button
            type="button"
            className="link ml-2 inline-flex min-h-11 items-center disabled:text-ink/40"
            disabled={imageState === "pending"}
            onClick={() => {
              if (imageState !== "pending") void requestImage();
            }}
          >
            {imageState === "pending" ? t.imagePending : imageState === "failed" ? t.retryImage : t.retakePhoto}
          </button>
        )}
        <Link
          href={`${localizePath("/questions", locale)}?again=1`}
          className="link group/link ml-2 inline-flex min-h-11 items-center gap-1.5"
        >
          {t.again} <span className="arrow" aria-hidden>→</span>
        </Link>
      </div>
      {/* One announcement for whichever action just landed. */}
      <p role="status" className="sr-only">
        {flash === "share" ? t.shared : flash === "publish" ? t.published : flash === "withdraw" ? t.withdrawn : ""}
      </p>
      <AnimatePresence initial={false}>
        {!canPublish && (
          <motion.p key="hint" id="publish-hint" {...notice()} className="mt-5 text-ink/70">
            {t.publishNeedsPhoto}
          </motion.p>
        )}
        {drink.imageUrl && imageState === "failed" && (
          <motion.p key="retake-failed" {...notice()} className="mt-5 text-ink/70">
            {t.imageFailed}
          </motion.p>
        )}
        {drink.published && drink.slug && (
          <motion.p key="published" {...notice()} className="mt-5">
            {t.publishedNote}{" "}
            <Link href={localizePath(`/cocktail/${drink.slug}`, locale)} className="link">
              {t.viewPublic}
            </Link>
          </motion.p>
        )}
        {actionError && (
          <motion.div key="error" {...notice()} className="mt-5">
            <Alert variant="error" className="rounded-none">
              <AlertDescription className="text-ink">{t.actionFailed}</AlertDescription>
            </Alert>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <>
    <Handover field={fieldColor}>
    <motion.div key="ready" ref={focusTitle}>
    <DrinkSheet
      recipe={recipe}
      mood={drink.mood}
      imageUrl={drink.imageUrl}
      dict={dict}
      stamp={stamp}
      moodLabel={drink.mood ? moodLabels[drink.mood] : null}
      ticketKey={drink.slug ?? drink.id}
      note={drink.closestStrong ? dict.drink.closestStrong : undefined}
      actions={actions}
      photoFallback={
        <AnimatePresence initial={false}>
          {(!drink.imageUrl || handing) && (
            <motion.div
              key="shadow-shaker"
              className="absolute inset-0"
              exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
            >
              {photoFallback}
            </motion.div>
          )}
        </AnimatePresence>
      }
      develop
    />
    </motion.div>
    </Handover>
    <dialog
      ref={withdrawDialog}
      aria-labelledby={withdrawTitleId}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] border border-ink/20 bg-bone p-6 text-ink backdrop:bg-ink/40"
      {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      onClose={(event) => {
        const dialog = event.currentTarget;
        const choice = dialog.returnValue;
        dialog.returnValue = "";
        if (choice === "withdraw") void togglePublish();
      }}
    >
      <h2 id={withdrawTitleId} className="text-lead font-medium">
        {t.withdrawAsk}
      </h2>
      <p className="mt-3 text-pretty">{t.withdrawNote}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" autoFocus onClick={() => withdrawDialog.current?.close()}>
          {t.withdrawKeep}
        </Button>
        <Button type="button" onClick={() => withdrawDialog.current?.close("withdraw")}>
          {t.withdrawConfirm}
        </Button>
      </div>
    </dialog>
    {/* The menu card, shown before it is saved or sent. */}
    <dialog
      ref={shareDialog}
      aria-labelledby={shareTitleId}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] border border-ink/20 bg-bone p-5 text-ink backdrop:bg-ink/40"
      {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
    >
      <h2 id={shareTitleId} className="text-lead font-medium">
        {t.sharePreview}
      </h2>
      <p className="mt-2 text-small text-pretty text-note">{t.shareHint}</p>
      {card && (
        // eslint-disable-next-line @next/next/no-img-element -- a canvas export, not a Next image
        <img
          src={card.url}
          alt=""
          width={1080}
          height={1350}
          className="mx-auto mt-4 block h-auto max-h-[58svh] w-auto max-w-full border border-ink/10"
        />
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" autoFocus onClick={() => shareDialog.current?.close()}>
          {t.shareClose}
        </Button>
        <Button type="button" onClick={() => void saveCard()}>
          {t.shareSave}
        </Button>
      </div>
    </dialog>
    </>
  );
}

/**
 * Holds the mood field while one screen hands over to the next. The colour sits
 * on this wrapper, outside the screens, so it never blinks between them; each
 * screen lets go on `exit` before the next mounts. It is painted, not eased: the
 * first colour arrives with the drink, and easing from paper under the skeleton
 * would read as a sweep.
 */
function Handover({ field, children }: { field: string | undefined; children: React.ReactNode }) {
  return (
    <div style={{ backgroundColor: field }}>
      <AnimatePresence mode="wait" initial={false}>
        {children}
      </AnimatePresence>
    </div>
  );
}

/**
 * The fixed slot that shows work in progress, then the result, without changing
 * the button's width: an empty 14px box at rest.
 */
function Busy({ state }: { state: "busy" | "done" | null }) {
  return (
    <span className="relative inline-flex size-3.5 shrink-0 items-center justify-center">
      <AnimatePresence initial={false} mode="wait">
        {state === "busy" ? (
          <motion.span
            key="busy"
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
            transition={{ duration: DUR.feedback, ease: EASE_OUT }}
          >
            <Spinner aria-hidden role="presentation" className="size-3.5" />
          </motion.span>
        ) : state === "done" ? (
          <motion.span
            key="done"
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
            transition={{ duration: DUR.feedback, ease: EASE_OUT }}
          >
            <svg viewBox="0 0 10 10" aria-hidden className="size-3.5">
              <motion.path
                d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="square"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: DUR.feedback, ease: EASE_OUT }}
              />
            </svg>
          </motion.span>
        ) : null}
      </AnimatePresence>
    </span>
  );
}
