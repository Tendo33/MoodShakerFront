"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The header's link to the menu, highlighted when the menu is active.
 */
export function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  const current = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className="nav-link min-h-8 px-2 text-[0.75rem] sm:min-h-[2.375rem] sm:px-3.5 sm:text-[0.875rem]"
    >
      {children}
    </Link>
  );
}
