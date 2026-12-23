import { localizePath, type Locale } from "@/lib/i18n";

/** The menu's address for a set of filters; those left out are left out of it. */
export function menuHref(locale: Locale, filters: object): string {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) if (value) search.set(name, value);
  return localizePath("/gallery", locale) + (search.size ? `?${search}` : "");
}

const LAST_MENU = "moodshaker:menu";
/** What the menu itself keeps in the address, beside the filters. */
const OWN = ["q", "sort", "mybar"];

/** Puts the menu's own state in the address, and notes the address for the way back from a drink. */
export function rememberMenu(state: Record<string, string>): void {
  const url = new URL(window.location.href);
  for (const [name, value] of Object.entries(state)) if (value) url.searchParams.set(name, value); else url.searchParams.delete(name);
  // Next's own state goes back in, so this is no navigation to it.
  if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  try {
    sessionStorage.setItem(LAST_MENU, url.pathname + url.search);
  } catch {
    // The way back then leads to the whole menu.
  }
}

/** A filter's address with the search and the order as they stand. */
export function withMenuState(href: string): string {
  const now = new URLSearchParams(window.location.search);
  const url = new URL(href, window.location.origin);
  for (const name of OWN) if (now.get(name)) url.searchParams.set(name, now.get(name)!);
  return url.pathname + url.search;
}

/** The menu as it was last seen in this tab, in this language. */
export function lastMenu(locale: Locale): string | null {
  try {
    const last = sessionStorage.getItem(LAST_MENU);
    return last?.startsWith(localizePath("/gallery", locale)) ? last : null;
  } catch {
    return null;
  }
}

/** Whether the page before this one, in this tab, was at that address. */
export function cameFrom(path: string): boolean {
  const { navigation } = window as unknown as { navigation?: { currentEntry: { index: number } | null; entries: () => { url: string | null }[] } };
  const before = navigation?.entries()[(navigation.currentEntry?.index ?? 0) - 1]?.url;
  return Boolean(before) && new URL(before!).pathname + new URL(before!).search === path;
}
