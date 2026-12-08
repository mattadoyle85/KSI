import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

/** Minimal checkbox matching the beUI data-table's API (checked / indeterminate). */
export function Checkbox({
  checked,
  indeterminate,
  onCheckedChange,
  "aria-label": ariaLabel,
}: {
  checked?: boolean;
  indeterminate?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  "aria-label"?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? "mixed" : !!checked}
      aria-label={ariaLabel}
      onClick={() => onCheckedChange?.(!checked)}
      className={cn(
        "flex size-4 items-center justify-center rounded-[5px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        checked || indeterminate
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-background hover:border-muted-foreground",
      )}
    >
      {indeterminate ? <Minus className="size-3" /> : checked ? <Check className="size-3" /> : null}
    </button>
  );
}
