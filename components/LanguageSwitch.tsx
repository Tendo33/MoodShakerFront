"use client";

import { usePathname } from "next/navigation";
import { LOCALE_COOKIE, localizePath, type Locale } from "@/lib/i18n";

/** Same page in the other language. The choice is remembered for locale-less URLs. */
export function LanguageSwitch({ locale, label, ariaLabel }: { locale: Locale; label: string; ariaLabel: string }) {
  const pathname = usePathname();
  const target: Locale = locale === "cn" ? "en" : "cn";

  return (
    <a
      href={localizePath(pathname, target)}
      hrefLang={target === "cn" ? "zh-CN" : "en"}
      lang={target === "cn" ? "zh-CN" : "en"}
      aria-label={ariaLabel}
      onClick={(event) => {
        document.cookie = `${LOCALE_COOKIE}=${target}; path=/; max-age=31536000; samesite=lax`;
        event.currentTarget.href = localizePath(pathname, target) + window.location.search;
      }}
      className="nav-link min-h-8 px-2 text-[0.75rem] sm:min-h-[2.375rem] sm:px-3.5 sm:text-[0.9375rem]"
    >
      <span className="max-[419px]:hidden">{label}</span>
      <span aria-hidden className="min-[420px]:hidden">
        {target === "en" ? "EN" : "中"}
      </span>
    </a>
  );
}
