import NumberFlow from "@number-flow/react";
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
        "items-baseline border-b border-rule py-2.5 text-lg",
        // "To top" has no figure to line up, and must not push the columns about.
        unit || number ? "grid grid-cols-subgrid" : "flex justify-between",
        className,
      )}
    >
      <span className="min-w-0 pe-5">{name}</span>
      <span className="display num text-end text-[27px] leading-tight">{number ? <NumberFlow value={Number(amount)} format={{ maximumFractionDigits: 2 }} /> : amount}</span>
      {unit && <span className="ps-1.5 text-[15px]">{unit}</span>}
    </li>
  );
}
