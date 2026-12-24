import { cn } from "@/lib/utils";

/** Two wordings in one place, as wide as the longer, so changing from one to the other moves nothing. */
export function Swap({ on, off, turned }: { on: React.ReactNode; off: React.ReactNode; turned: boolean }) {
  return (
    <span className="grid">
      {[off, on].map((words, index) => {
        const shown = turned === (index === 1);
        return <span key={index} aria-hidden={!shown} className={cn("col-start-1 row-start-1 inline-flex items-center justify-center gap-2", !shown && "invisible")}>{words}</span>;
      })}
    </span>
  );
}
