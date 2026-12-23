"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useOptimistic, useState, useTransition } from "react";
import { MoreFilters } from "@/components/MoreFilters";
import { Button } from "@/components/ui/button";
import { FilterLink } from "@/components/ui/filter-link";
import type { Dictionary } from "@/lib/dictionaries";
import { ALCOHOL_LEVELS, BASE_SPIRITS, FLAVOR_PROFILES, MOODS, type AlcoholLevel, type BaseSpirit, type FlavorProfile, type Mood } from "@/lib/domain/vocabulary";
import { type Locale } from "@/lib/i18n";
import { menuHref, withMenuState } from "@/lib/menu-href";

/** The menu says here how many drinks it shows, for the filters that stand above it. */
export const MenuCount = createContext<(count: string | null) => void>(() => undefined);

export interface MenuChoice {
  mood?: Mood;
  alcohol?: AlcoholLevel;
  spirit?: BaseSpirit;
  flavor?: FlavorProfile;
}

/**
 * The menu's room and the doors and filters that change it. What is pressed shows at once and the next press
 * builds on it; the drinks follow when the server has them, with the page where it was.
 */
export function MenuRoom({
  locale,
  chosen: served,
  dict,
  children,
}: {
  locale: Locale;
  chosen: MenuChoice;
  dict: Pick<Dictionary, "gallery" | "recipe" | "options" | "vocab">;
  children: React.ReactNode;
}) {
  const t = dict.gallery;
  const router = useRouter();
  const [chosen, choose] = useOptimistic(served);
  const [pending, start] = useTransition();
  const [count, setCount] = useState<string | null>(null);
  const comma = locale === "cn" ? "，" : ", ";

  const to = (next: MenuChoice) => {
    const href = menuHref(locale, next);
    return {
      href,
      scroll: false,
      onNavigate: (event: { preventDefault: () => void }) => {
        event.preventDefault();
        start(() => {
          choose(next);
          router.push(withMenuState(href), { scroll: false });
        });
      },
    };
  };
  const row = <T extends string>(name: keyof MenuChoice, codes: readonly T[], label: (code: T) => string) => [
    { code: undefined, label: t.all, link: to({ ...chosen, [name]: undefined }), current: !chosen[name] },
    ...codes.map((code) => ({ code, label: label(code), link: to({ ...chosen, [name]: code }), current: chosen[name] === code })),
  ];
  const finer = [
    { label: dict.recipe.strength, items: row("alcohol", ALCOHOL_LEVELS, (code) => dict.vocab.alcohol[code]) },
    { label: dict.recipe.spirit, items: row("spirit", BASE_SPIRITS, (code) => dict.vocab.spirits[code]) },
    { label: dict.recipe.flavor, items: row("flavor", FLAVOR_PROFILES, (code) => dict.vocab.flavors[code]) },
  ];
  const finerChosen = [
    chosen.alcohol && dict.vocab.alcohol[chosen.alcohol],
    chosen.spirit && dict.vocab.spirits[chosen.spirit],
    chosen.flavor && dict.vocab.flavors[chosen.flavor],
  ].filter(Boolean);

  return (
    <div data-room={chosen.mood} className="px-(--pad) pt-24 pb-20 max-[760px]:pt-18">
      <h1 className="text-page">{t.title}</h1>
      <nav aria-label={t.moods} className="doors mt-5 max-[760px]:mt-3">
        {row("mood", MOODS, (code) => dict.options.moods[code].label).map(({ code, label, link, current }) => (
          <Link key={code ?? "all"} {...link} data-mood={code} aria-current={current || undefined} className={code ? undefined : "paper"}>{label}</Link>
        ))}
      </nav>

      <MoreFilters label={t.more} chosen={finerChosen.length > 0 ? (locale === "cn" ? `：${finerChosen.join("、")}` : `: ${finerChosen.join(", ")}`) : ""} count={count && !pending ? comma + count : ""}>
        {finer.map((axis) => (
          <nav key={axis.label} aria-label={axis.label} className="grid grid-cols-[6em_minmax(0,1fr)] items-start border-t border-rule py-1.5 max-[760px]:grid-cols-1">
            <span aria-hidden className="pt-2.5 font-semibold max-[760px]:pb-1">{axis.label}</span>
            <div className="-mx-3 flex flex-wrap max-[760px]:mx-0">
              {axis.items.map(({ code, label, link, current }) => (
                <FilterLink key={code ?? "all"} {...link} current={current}>{label}</FilterLink>
              ))}
            </div>
          </nav>
        ))}
      </MoreFilters>
      {finerChosen.length > 0 && (
        <Button variant="link" size="inline" render={<Link {...to({})} />}>{t.reset}</Button>
      )}

      <div aria-busy={pending} className="transition-opacity duration-(--dur-feedback) aria-busy:opacity-60">
        <MenuCount value={setCount}>{children}</MenuCount>
      </div>
    </div>
  );
}
