import { ChevronDown } from "lucide-react";

/** The menu's finer filters, folded away until one is chosen. */
export function MoreFilters({ label, chosen, children }: { label: string; chosen: string; children: React.ReactNode }) {
  return (
    <details className="group mt-3" open={chosen !== ""}>
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
        <ChevronDown className="-ms-1 size-5 transition-transform duration-(--dur-feedback) group-open:rotate-180" aria-hidden />
        {label}
        {chosen}
      </summary>
      {children}
    </details>
  );
}
