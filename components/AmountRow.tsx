import { cn } from "@/lib/utils";

/** An ingredient and how much of it, in figures you can read from the other side of the counter. */
export function AmountRow({
  name,
  amount,
  unit,
  className,
}: {
  name: React.ReactNode;
  amount: React.ReactNode;
  unit: string | null;
  className?: string;
}) {
  return (
    <li className={cn("flex items-baseline justify-between gap-5 border-b border-rule py-2.5 text-lg", className)}>
      <span className="min-w-0">{name}</span>
      <Amount amount={amount} unit={unit} />
    </li>
  );
}

export function Amount({ amount, unit }: { amount: React.ReactNode; unit: string | null }) {
  return (
    <span className="display num shrink-0 text-end text-[27px] leading-tight max-w-[50%]">
      {amount}
      {unit && <small className="ms-1.5 font-sans text-[15px] font-normal">{unit}</small>}
    </span>
  );
}
