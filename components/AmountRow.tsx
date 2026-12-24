import NumberFlow from "@number-flow/react";
import { asFigures } from "@/lib/measures";
import { cn } from "@/lib/utils";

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
        "grid grid-cols-subgrid items-baseline border-b border-rule py-2.5 text-lg",
        className,
      )}
    >
      <span className="min-w-0 pe-5">{name}</span>
      <span className={cn("display num text-end text-section leading-tight [--number-flow-mask-height:0.1em]", !unit && !number && "col-span-2")}>{number ? <NumberFlow value={Number(amount)} format={{ maximumFractionDigits: 2 }} /> : asFigures(amount)}</span>
      {unit && <span className="ps-1.5 text-sm">{unit}</span>}
    </li>
  );
}
