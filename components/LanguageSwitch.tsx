"use client";

import { usePathname } from "next/navigation";
import { LOCALE_COOKIE, localizePath, type Locale } from "@/lib/i18n";

/** Same page in the other language. The choice is remembered for locale-less URLs. */
export function LanguageSwitch({
  locale,
  label,
  ariaLabel,
  variant = "nav",
}: {
  locale: Locale;
  label: string;
  ariaLabel: string;
  variant?: "nav" | "footer";
}) {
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
      className={
        variant === "footer"
          ? "text-note transition-colors hover:text-ink hover:underline underline-offset-4"
          : "nav-link min-h-8 px-1.5 text-[0.75rem] sm:px-3 sm:text-[0.8125rem]"
      }
    >
      {variant === "footer" ? (
        label
      ) : (
        <>
          <span className="max-[419px]:hidden">{label}</span>
          <span aria-hidden className="min-[420px]:hidden">
            {target === "en" ? "EN" : "中"}
          </span>
        </>
      )}
    </a>
  );
}
