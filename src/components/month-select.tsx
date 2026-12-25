"use client";

import { addMonths, formatYearMonth, monthLabel, parseYearMonth } from "@/lib/dates";
import { Button } from "@/components/ui/button";

export function MonthSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (month: string) => void;
}) {
  const current = parseYearMonth(value);

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onChange(formatYearMonth(addMonths(current, -1)))}
      >
        Previous
      </Button>
      <p className="min-w-36 text-center text-sm font-medium">{monthLabel(current)}</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onChange(formatYearMonth(addMonths(current, 1)))}
      >
        Next
      </Button>
    </div>
  );
}
