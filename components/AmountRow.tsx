import NumberFlow from "@number-flow/react";
import { cn } from "@/lib/utils";

/** "1 1/2" as a bartender writes it, so the one and the half do not read as eleven. */
export const asFigures = (amount: string) =>
  amount.replace(/(\d)?\s*\b(1\/2|1\/4|3\/4)\b/g, (_, whole: string | undefined, part: string) => `${whole ?? ""}${{ "1/2": "½", "1/4": "¼", "3/4": "¾" }[part]}`);

/**
 * An ingredient and how much of it, in figures you can read from the other side of the counter. A number rolls to its new
 * value when servings or units change. Goes in an `.amounts` list.
 */
export function AmountRow({
  name,
  amount,
  unit,
  className,
}: {
  name: React.ReactNode;
  amount: string;
  unit: string | null;
  className?: string;
}) {
  const number = /^\d+(?:\.\d+)?$/.test(amount);
  return (
    <li
      className={cn(
        "items-baseline border-b border-rule py-2.5 text-lg",
        // "To top" has no figure to line up, and must not push the columns about.
        unit || number ? "grid grid-cols-subgrid" : "flex justify-between",
        className,
      )}
    >
      <span className="min-w-0 pe-5">{name}</span>
      <span className="display num text-end text-section leading-tight">{number ? <NumberFlow value={Number(amount)} format={{ maximumFractionDigits: 2 }} /> : asFigures(amount)}</span>
      {unit && <span className="ps-1.5 text-sm">{unit}</span>}
    </li>
  );
}
