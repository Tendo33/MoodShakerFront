import Link from "next/link";

/** One value of one filter in the menu. */
export function FilterLink({ href, current, children }: { href: string; current: boolean; children: React.ReactNode }) {
  return <Link href={href} aria-current={current || undefined} className="option">{children}</Link>;
}
