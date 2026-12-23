import Link from "next/link";

/** One value of one filter in the menu. */
export function FilterLink({ current, ...props }: Omit<React.ComponentProps<typeof Link>, "className"> & { current: boolean }) {
  return <Link {...props} aria-current={current || undefined} className="option" />;
}
