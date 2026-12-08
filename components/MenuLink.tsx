"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LinkHint } from "@/components/LinkHint";

/** Header navigation link with immediate pending feedback on slow transitions. */
export function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  const current = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className="nav-link min-h-8 px-1.5 text-[0.75rem] sm:px-3 sm:text-[0.8125rem]"
    >
      <LinkHint />
      {children}
    </Link>
  );
}
