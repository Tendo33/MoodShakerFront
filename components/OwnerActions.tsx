"use client";

import Link from "next/link";
import { useState } from "react";
import { ShareCard } from "@/components/ShareCard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogFooter, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { toastManager } from "@/components/ui/toast";
import { callApi } from "@/lib/client";
import type { DrinkView } from "@/lib/db/drinks";
import type { Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe-view";
import { localizePath, type Locale } from "@/lib/i18n";

/** What the guest who poured a drink can do with it: a card, the public menu, another photograph. */
export function OwnerActions({
  drink,
  recipe,
  token,
  locale,
  dict,
  photographing,
  onRetake,
  onChange,
}: {
  drink: DrinkView;
  recipe: RecipeView;
  token: string;
  locale: Locale;
  dict: Pick<Dictionary, "drink" | "vocab" | "bar">;
  photographing: boolean;
  onRetake: () => void;
  onChange: (drink: DrinkView) => void;
}) {
  const t = dict.drink;
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const publicPath = drink.published && drink.slug ? localizePath(`/cocktail/${drink.slug}`, locale) : null;
  const canPublish = drink.published || Boolean(drink.imageUrl);

  async function setPublished(published: boolean) {
    setBusy(true);
    setAsking(false);
    const result = await callApi<DrinkView>(`/api/drinks/${drink.id}/publish`, { editToken: token }, published ? "POST" : "DELETE");
    setBusy(false);
    if (result.ok) {
      onChange(result.data);
      toastManager.add({ title: published ? t.published : t.withdrawn, type: "success" });
    } else {
      toastManager.add({ title: t.actionFailed, type: "error" });
    }
  }

  return (
    <div data-no-print className="mt-10 border-t border-rule pt-8">
      <div className="flex flex-wrap gap-3">
        <ShareCard recipe={recipe} imageUrl={drink.imageUrl} mood={drink.mood} name={drink.slug ?? drink.id} publicPath={publicPath} dict={dict} />
        <Button
          size="sm"
          variant="quiet"
          loading={busy}
          disabled={!canPublish}
          aria-describedby={canPublish ? undefined : "publish-hint"}
          onClick={() => (drink.published ? setAsking(true) : void setPublished(true))}
        >
          {drink.published ? t.withdraw : t.publish}
        </Button>
        <span role="status" className="sr-only">{busy && (drink.published ? t.withdrawing : t.publishing)}</span>
        {drink.imageUrl && (
          <Button size="sm" variant="quiet" loading={photographing} onClick={onRetake}>
            {t.retakePhoto}
          </Button>
        )}
      </div>
      {!canPublish && <p id="publish-hint" className="mt-3 text-note">{t.publishNeedsPhoto}</p>}
      {publicPath && (
        <p className="mt-3">
          {t.publishedNote} <Link href={publicPath} className="underlined in-line">{t.viewPublic}</Link>
        </p>
      )}

      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogPopup closeLabel={dict.bar.close}>
          <DialogTitle>{t.withdrawAsk}</DialogTitle>
          <DialogDescription>{t.withdrawNote}</DialogDescription>
          <DialogFooter>
            <Button variant="quiet" onClick={() => setAsking(false)}>{t.withdrawKeep}</Button>
            <Button onClick={() => void setPublished(false)}>{t.withdrawConfirm}</Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </div>
  );
}
