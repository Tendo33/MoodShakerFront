import Link from "next/link";

/** One value of one filter in the menu. */
export function FilterLink({ href, current, children }: { href: string; current: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={current || undefined}
      className="inline-flex min-h-11 items-center rounded-md px-3 transition-colors duration-(--dur-feedback) hover:bg-ink/10 aria-[current=true]:bg-ink aria-[current=true]:text-paper"
    >
      {children}
    </Link>
  );
}
