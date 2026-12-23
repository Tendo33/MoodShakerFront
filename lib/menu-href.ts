import { localizePath, type Locale } from "@/lib/i18n";

/** The menu's address for a set of filters; those left out are left out of it. */
export function menuHref(locale: Locale, filters: object): string {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) if (value) search.set(name, value);
  return localizePath("/gallery", locale) + (search.size ? `?${search}` : "");
}
