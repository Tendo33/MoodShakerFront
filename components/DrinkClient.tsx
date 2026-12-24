"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { BackupPanel } from "@/components/BackupPanel";
import { Notice, type Suggestion } from "@/components/Notice";
import { OwnerActions } from "@/components/OwnerActions";
import { PouringTicket } from "@/components/PouringTicket";
import { RecipeSheet, type RecipeLabels } from "@/components/RecipeSheet";
import { Button } from "@/components/ui/button";
import { usePrivateDrink } from "@/components/usePrivateDrink";
import { parseLastOrder, readLastOrderRaw } from "@/lib/client";
import type { Dictionary } from "@/lib/dictionaries";
import { EMPTY_PARTIAL } from "@/lib/domain/partial";
import { localize } from "@/lib/domain/recipe-view";
import { localizePath, type Locale } from "@/lib/i18n";
import { settlePour, startLivePour } from "@/lib/live-pour";

/**
 * A private drink's own page, from the first word written to the photograph.
 * The recipe replaces the ticket in place: same glass, same sheet of paper.
 */
export function DrinkClient({
  id,
  locale,
  dict,
  suggestions,
}: {
  id: string;
  locale: Locale;
  dict: RecipeLabels & Pick<Dictionary, "drink" | "backup" | "questions">;
  suggestions: Suggestion[];
}) {
  const t = dict.drink;
  const router = useRouter();
  const { phase, drink, live, token, mood, photo, takePhoto, replaceDrink, askAgain } = usePrivateDrink(id);
  const [retrying, setRetrying] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const questions = localizePath("/questions", locale);

  // Whoever arrived from a form that is gone starts reading at the title.
  const arrive = useCallback((node: HTMLElement | null) => {
    if (node && document.activeElement === document.body) node.querySelector<HTMLElement>("h1[tabindex]")?.focus({ preventScroll: true });
  }, []);

  async function pourAgain() {
    const order = live?.order ?? parseLastOrder(readLastOrderRaw());
    if (!order) {
      router.push(questions);
      return;
    }
    setRetrying(true);
    setRefused(null);
    const result = await startLivePour(locale, order);
    if (result.ok) {
      settlePour(id);
      router.replace(localizePath(`/drink/${result.id}`, locale));
      return;
    }
    setRetrying(false);
    setRefused(result.code === "RATE_LIMITED" ? dict.questions.errors.rateLimited : dict.questions.errors.unavailable);
  }

  if (drink && token) {
    const recipe = localize(drink.recipe, locale);
    return (
      <div ref={arrive}>
        <RecipeSheet
          locale={locale}
          recipe={recipe}
          mood={drink.mood}
          imageUrl={drink.imageUrl}
          drinkKey={drink.slug ?? drink.id}
          visitKey={drink.id}
          dict={dict}
          note={drink.closestStrong ? t.closestStrong : undefined}
          actions={
            <Button variant="quiet" render={<Link href={`${questions}?again=1`} />}>
              {t.again}
            </Button>
          }
          photo={(photo === "pending" || photo === "failed" || !drink.imageUrl) && (
            <div data-no-print className="flex min-h-11 flex-wrap items-center justify-center gap-x-4 pt-2 text-sm">
              {photo === "pending" ? (
                <p role="status" className="waiting">{t.imagePending}</p>
              ) : photo === "failed" ? (
                <>
                  <p role="alert">{t.imageFailed}</p>
                  <Button variant="link" size="inline" onClick={() => void takePhoto("retake")}>{t.retryImage}</Button>
                </>
              ) : (
                <Button variant="link" size="inline" onClick={() => void takePhoto("retake")}>{t.takePhoto}</Button>
              )}
            </div>
          )}
          manage={
            <OwnerActions
              drink={drink}
              recipe={recipe}
              token={token}
              locale={locale}
              dict={dict}
              photographing={photo === "pending"}
              onRetake={() => void takePhoto("retake")}
              onChange={replaceDrink}
            />
          }
        />
      </div>
    );
  }

  switch (phase) {
    case "live":
    case "waiting":
      return <PouringTicket partial={live?.partial ?? EMPTY_PARTIAL} stage={live?.stage ?? null} mood={mood} lost={phase === "waiting"} t={dict.pour} />;

    case "pourFailed":
      return (
        <Notice alert room={mood} title={dict.pour.failedTitle} body={dict.pour.failedBody} suggestionsTitle={t.fromMenu} suggestions={suggestions}>
          <Button loading={retrying} onClick={() => void pourAgain()}>{dict.pour.retry}</Button>
          <Button
            variant="quiet"
            render={<Link href={live?.order.remixFromSlug ? `${questions}?remix=${encodeURIComponent(live.order.remixFromSlug)}` : `${questions}?again=1`} />}
          >
            {dict.pour.edit}
          </Button>
          {refused && <p role="alert" className="w-full font-semibold">{refused}</p>}
        </Notice>
      );

    case "missing":
      return (
        <Notice title={t.missingTitle} body={t.missingBody} suggestionsTitle={t.fromMenu} suggestions={suggestions}>
          <Button render={<Link href={questions} />}>{t.missingAction}</Button>
          <BackupPanel labels={dict.backup} mode="import" />
        </Notice>
      );

    case "failed":
      return (
        <Notice alert title={t.loadFailedTitle} body={t.loadFailedBody} suggestionsTitle={t.fromMenu} suggestions={suggestions}>
          <Button onClick={askAgain}>{t.retry}</Button>
        </Notice>
      );

    default:
      return (
        <section data-room={mood ?? undefined} className="split" aria-busy>
          <div className="side" />
          <div className="ticket paper min-h-[calc(100svh-(--spacing(52.5)))]">
            <p role="status" className="waiting text-lg">{t.loading}</p>
          </div>
        </section>
      );
  }
}
