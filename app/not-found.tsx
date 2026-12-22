import Link from "next/link";
import { headers } from "next/headers";
import { Notice } from "@/components/Notice";
import { menuSuggestions } from "@/lib/summaries";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { getDictionary } from "@/lib/dictionaries";
import { DEFAULT_LOCALE, isLocale, localizePath } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

/**
 * Rendered for any unmatched URL. It sits outside `[lang]`, so it draws its own
 * header and footer, taking the locale from the header `proxy.ts` set.
 */
export default async function NotFound() {
  const header = (await headers()).get("x-locale");
  const locale = isLocale(header) ? header : DEFAULT_LOCALE;
  const dict = getDictionary(locale);

  return (
    <>
      <SiteHeader locale={locale} dict={dict} />
      <main id="main">
        <Notice
          title={dict.notFound.title}
          body={dict.notFound.body}
          suggestionsTitle={dict.drink.fromMenu}
          suggestions={await menuSuggestions(locale)}
        >
          <Button render={<Link href={localizePath("/", locale)} />}>
            {dict.notFound.home}
          </Button>
        </Notice>
      </main>
      <SiteFooter locale={locale} dict={dict} />
    </>
  );
}
