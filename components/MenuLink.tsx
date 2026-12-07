"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Header navigation link to the Menu, styled on the Apple 13px nav grid.
 */
export function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  const current = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className="nav-link min-h-8 px-1.5 text-[0.75rem] sm:px-3 sm:text-[0.8125rem]"
    >
      {children}
    </Link>
  );
}
