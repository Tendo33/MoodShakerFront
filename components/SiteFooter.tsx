import Link from "next/link";
import { LinkPending } from "@/components/LinkPending";
import type { Dictionary } from "@/lib/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function Logo({ locale, dict, className }: { locale: Locale; dict: Pick<Dictionary, "nav">; className?: string }) {
  return (
    <Link href={localizePath("/", locale)} aria-label={dict.nav.home} className={cn("display inline-flex min-h-11 items-center text-mark font-normal", className)}>
      MoodShaker
    </Link>
  );
}

/** The floor of the room: its own ink, so a coloured page does not end on a strip of white. */
export function SiteFooter({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const gallery = localizePath("/gallery", locale);
  const links = [
    { href: localizePath("/questions", locale), label: dict.nav.shake },
    { href: gallery, label: dict.nav.menu },
    { href: `${gallery}?alcohol=none`, label: dict.vocab.alcohol.none },
  ];
  return (
    <footer className="bg-ink px-(--pad) pt-8 pb-9 text-paper [&_a:focus-visible]:outline-paper">
      <div className="flex flex-wrap items-center justify-between gap-x-10">
        <Logo locale={locale} dict={dict} />
        <ul className="flex gap-x-7">
          {links.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="inline-flex min-h-11 items-center underline-offset-[0.3em] hover:underline">{link.label}<LinkPending /></Link>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-2 break-keep text-paper/75">{dict.footer.disclaimer}</p>
    </footer>
  );
}
