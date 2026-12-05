"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";
import { Camera } from "lucide-react";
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

type Labels = Pick<Dictionary, "drink" | "recipe" | "vocab" | "backup" | "guided" | "bar">;
type Phase = "loading" | "missing" | "failed" | "ready";
type ImageState = "idle" | "pending" | "failed";
type Busy = "publish" | "withdraw" | "share" | null;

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
  const token = savedDrinks?.find((item) => item.id === id)?.editToken ?? null;
  const savedMood = savedDrinks?.find((item) => item.id === id)?.mood ?? null;

  const [fetchPhase, setFetchPhase] = useState<Phase>("loading");
  const [attempt, setAttempt] = useState(0);
  const [drink, setDrink] = useState<DrinkView | null>(null);
  const [imageState, setImageState] = useState<ImageState>("idle");
  const [busy, setBusy] = useState<Busy>(null);
  const [flash, setFlash] = useState<Busy>(null);
  const [actionError, setActionError] = useState(false);
  const reduce = useReducedMotion();

  const [handing, setHanding] = useState(false);
  const handingTimer = useRef<number | null>(null);
  const hadImage = useRef(false);
  const withdrawDialog = useRef<HTMLDialogElement>(null);
  const shareDialog = useRef<HTMLDialogElement>(null);
  const withdrawTitleId = useId();
  const shareTitleId = useId();
  const [card, setCard] = useState<{ url: string; blob: Blob; filename: string; title: string } | null>(null);

  const focusTitle = useCallback((node: HTMLElement | null) => {
    if (!node || document.activeElement !== document.body) return;
    node.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }, []);

  useEffect(() => () => window.clearTimeout(handingTimer.current ?? undefined), []);
  useEffect(() => () => {
    if (card) URL.revokeObjectURL(card.url);
  }, [card]);

  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), 1600);
    return () => window.clearTimeout(timer);
  }, [flash]);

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

      const triedKey = `moodshaker:image-tried:${id}`;
      if (result.data.imageUrl) return;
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

  const screenExit = { opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } };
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
      <motion.div key="loading" exit={screenExit} role="status" aria-live="polite">
        <div className="bg-canvas">
          <div className="sheet grid gap-8 py-8 opacity-100 motion-safe:opacity-0 motion-safe:[animation:skeleton-in_var(--dur-feedback)_var(--ease-out)_200ms_forwards] lg:grid-cols-12 lg:gap-12 lg:py-12">
            <div
              className="studio-plinth aspect-[4/4.3] w-full rounded-[28px] lg:col-span-5 lg:aspect-[4/5]"
              style={{ "--plinth-mood": fieldColor ?? "#ccc0b0" } as CSSProperties}
            />
            <div className="flex flex-col gap-4 lg:col-span-7">
              <Skeleton className="h-5 w-28 rounded-full" />
              <Skeleton className="h-12 w-2/3 rounded-2xl" />
              <Skeleton className="mt-2 h-5 w-full rounded-xl [animation-delay:120ms]" />
              <Skeleton className="h-5 w-4/5 rounded-xl [animation-delay:180ms]" />
              <div className="mt-4 grid grid-cols-2 gap-3">
                {[0, 1, 2, 3].map((tile) => (
                  <div key={tile} className="studio-card rounded-2xl p-4">
                    <Skeleton className="h-3.5 w-1/3 rounded-full" />
                    <Skeleton className="mt-2.5 h-5 w-2/3 rounded-lg" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <span className="sr-only">{t.loading}</span>
      </motion.div>
    );
    return (
      <>
        <Handover>{screen}</Handover>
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
            <div className="mt-6 w-full rounded-3xl border border-ink/8 bg-surface/65 p-5">
              <BackupPanel labels={dict.backup} mode="import" />
            </div>
          )}
        </EmptyState>
      </motion.div>
    );
    return (
      <>
        <Handover>{screen}</Handover>
      </>
    );
  }

  const recipe = localize(drink.recipe, locale);

  const photoFallback = (
    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
      <motion.img
        src="/stages/shaker.webp"
        alt=""
        className="specimen w-[44%] max-w-[16rem] opacity-75"
        animate={imageState === "pending" && !reduce ? SHAKER_SOFT : SHAKER_REST}
        transition={imageState === "pending" && !reduce ? SHAKER_TRANSITION : { duration: DUR.feedback }}
      />
      <div className="mt-6 min-h-[5.5rem] w-full max-w-[20rem]">
        <AnimatePresence mode="wait" initial={false}>
          {imageState === "pending" ? (
            <motion.div key="pending" {...notice()} role="status">
              <p className="text-base font-medium text-ink">{t.imagePending}</p>
              <PourProgress seconds={30} className="mt-3.5" />
            </motion.div>
          ) : imageState === "failed" ? (
            <motion.div key="failed" {...notice()} className="flex flex-col items-center gap-3.5">
              <p className="text-base font-medium text-ink">{t.imageFailed}</p>
              <Button type="button" variant="secondary" size="lg" onClick={() => void requestImage()}>
                <Camera className="size-4" strokeWidth={1.75} aria-hidden />
                {t.retryImage}
              </Button>
            </motion.div>
          ) : (
            <motion.div key="idle" {...notice()} className="flex flex-col items-center gap-3.5">
              <Button type="button" variant="secondary" size="lg" onClick={() => void requestImage()}>
                <Camera className="size-4" strokeWidth={1.75} aria-hidden />
                {t.takePhoto}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );

  const canPublish = drink.published || Boolean(drink.imageUrl);

  const actions = (
    <div>
      <div className="flex flex-wrap items-center gap-2.5">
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
            className="link ml-1 inline-flex min-h-10 items-center px-2 text-small font-medium text-note hover:text-ink disabled:text-ink/35"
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
          className="link group/link ml-1 inline-flex min-h-10 items-center gap-1.5 px-2 text-small font-medium text-ink"
        >
          {t.again} <span className="arrow" aria-hidden>→</span>
        </Link>
      </div>

      <p role="status" className="sr-only">
        {flash === "share" ? t.shared : flash === "publish" ? t.published : flash === "withdraw" ? t.withdrawn : ""}
      </p>

      <AnimatePresence initial={false}>
        {!canPublish && (
          <motion.p key="hint" id="publish-hint" {...notice()} className="mt-4 text-small text-note">
            {t.publishNeedsPhoto}
          </motion.p>
        )}
        {drink.imageUrl && imageState === "failed" && (
          <motion.p key="retake-failed" {...notice()} className="mt-4 text-small text-note">
            {t.imageFailed}
          </motion.p>
        )}
        {drink.published && drink.slug && (
          <motion.p
            key="published"
            {...notice()}
            className="mt-4 inline-flex flex-wrap items-center gap-2 rounded-full bg-surface px-4 py-2 text-small text-ink"
          >
            <span aria-hidden className="size-2 rounded-full bg-success" />
            <span>{t.publishedNote}</span>
            <Link href={localizePath(`/cocktail/${drink.slug}`, locale)} className="link font-medium">
              {t.viewPublic}
            </Link>
          </motion.p>
        )}
        {actionError && (
          <motion.div key="error" {...notice()} className="mt-4">
            <Alert variant="error" className="rounded-2xl">
              <AlertDescription className="text-ink">{t.actionFailed}</AlertDescription>
            </Alert>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <>
      <Handover>
        <motion.div key="ready" ref={focusTitle}>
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
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-ink/10 bg-elevated p-6 text-ink shadow-2xl backdrop:bg-ink/45"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
        onClose={(event) => {
          const dialog = event.currentTarget;
          const choice = dialog.returnValue;
          dialog.returnValue = "";
          if (choice === "withdraw") void togglePublish();
        }}
      >
        <h2 id={withdrawTitleId} className="text-lead font-semibold">
          {t.withdrawAsk}
        </h2>
        <p className="mt-2.5 text-small text-pretty text-note">{t.withdrawNote}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <Button type="button" variant="secondary" size="lg" autoFocus onClick={() => withdrawDialog.current?.close()}>
            {t.withdrawKeep}
          </Button>
          <Button type="button" size="lg" onClick={() => withdrawDialog.current?.close("withdraw")}>
            {t.withdrawConfirm}
          </Button>
        </div>
      </dialog>

      <dialog
        ref={shareDialog}
        aria-labelledby={shareTitleId}
        className="m-auto w-[min(27rem,calc(100vw-2rem))] rounded-3xl border border-ink/10 bg-elevated p-6 text-ink shadow-2xl backdrop:bg-ink/45"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <h2 id={shareTitleId} tabIndex={-1} autoFocus className="text-lead font-semibold focus:outline-none">
          {t.sharePreview}
        </h2>
        <p className="mt-1.5 text-small text-pretty text-note">{t.shareHint}</p>
        {card && (
          // eslint-disable-next-line @next/next/no-img-element -- a canvas export, not a Next image
          <img
            src={card.url}
            alt=""
            width={1080}
            height={1350}
            className="mx-auto mt-4 block h-auto max-h-[58svh] w-auto max-w-full rounded-2xl border border-ink/8 shadow-sm"
          />
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <Button type="button" variant="secondary" size="lg" onClick={() => shareDialog.current?.close()}>
            {t.shareClose}
          </Button>
          <Button type="button" size="lg" onClick={() => void saveCard()}>
            {t.shareSave}
          </Button>
        </div>
      </dialog>
    </>
  );
}

function Handover({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-canvas">
      <AnimatePresence mode="wait" initial={false}>
        {children}
      </AnimatePresence>
    </div>
  );
}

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
                strokeLinecap="round"
                strokeLinejoin="round"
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
