import { notFound } from "next/navigation";
import { ReturnFocus } from "@/components/ReturnFocus";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { listPublishedDrinks } from "@/lib/db/drinks";
import { getDictionary } from "@/lib/dictionaries";
import { isLocale } from "@/lib/i18n";
import { orEmpty, summarize } from "@/lib/summaries";

export default async function LocaleLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = getDictionary(lang);

  const rows = await orEmpty(
    listPublishedDrinks({ limit: 48 }).then((page) => page.drinks),
    "layout",
  );
  return (
    <>
      <ReturnFocus />
      <SiteHeader locale={lang} dict={dict} drinks={rows.map((row) => summarize(row, lang))} />
      <main id="main">{children}</main>
      <SiteFooter locale={lang} dict={dict} />
    </>
  );
}
