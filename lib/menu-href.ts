import { localizePath, type Locale } from "@/lib/i18n";

/** The menu's address for a set of filters; those left out are left out of it. */
export function menuHref(locale: Locale, filters: object): string {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) if (value) search.set(name, value);
  return localizePath("/gallery", locale) + (search.size ? `?${search}` : "");
}

const LAST_MENU = "moodshaker:menu";
/** What the menu itself keeps in the address, beside the filters. */
const OWN = ["q", "sort", "mybar"] as const;
export type MenuState = Record<(typeof OWN)[number], string>;

const CAN_MAKE = "moodshaker:can-make";
/** "What I can make" pressed again leads to the address Next is already at, which moves nothing: the open menu is told instead. */
export const askCanMake = () => window.dispatchEvent(new Event(CAN_MAKE));
export function onCanMake(turnOn: () => void): () => void {
  window.addEventListener(CAN_MAKE, turnOn);
  return () => window.removeEventListener(CAN_MAKE, turnOn);
}

/** Puts the menu's own state in the address, and notes the address for the way back from a drink. */
export function rememberMenu(state: MenuState): void {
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

let sent: string | null = null;
/** Whether the menu's own filters led to this address. Whatever was typed while it was on its way then stays. */
export const sentByFilter = (address: URLSearchParams) => sent === address.toString();
export const arrived = () => void (sent = null);
export const expect = (address: URLSearchParams) => void (sent = address.toString());

/** A filter's address with the search and the order as they stand, for the filter to go to at once. */
export function withMenuState(href: string): string {
  const now = new URLSearchParams(window.location.search);
  const url = new URL(href, window.location.origin);
  for (const name of OWN) if (now.get(name)) url.searchParams.set(name, now.get(name)!);
  expect(url.searchParams);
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
