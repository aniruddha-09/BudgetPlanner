"use client";

import { useCurrency } from "@/components/currency-provider";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function intensity(amount: number, max: number) {
  if (amount <= 0 || max <= 0) return 0;
  const ratio = amount / max;
  if (ratio <= 0.2) return 1;
  if (ratio <= 0.4) return 2;
  if (ratio <= 0.6) return 3;
  if (ratio <= 0.8) return 4;
  return 5;
}

const LEVEL_CLASS = [
  "bg-muted text-muted-foreground",
  "bg-teal-100 text-teal-950 dark:bg-teal-950 dark:text-teal-100",
  "bg-teal-200 text-teal-950 dark:bg-teal-800 dark:text-teal-50",
  "bg-teal-400 text-white dark:bg-teal-600",
  "bg-teal-600 text-white dark:bg-teal-500",
  "bg-teal-800 text-white dark:bg-teal-300 dark:text-teal-950",
];

export function SpendHeatmap({
  days,
  month,
}: {
  days: { day: number; date: string; amount: number }[];
  month: string;
}) {
  const { format } = useCurrency();
  const [year, monthNumber] = month.split("-").map(Number);
  const firstWeekday = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
  const max = Math.max(0, ...days.map((item) => item.amount));
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const cells = [
    ...Array.from({ length: firstWeekday }, (_, index) => ({ key: `pad-${index}`, empty: true as const })),
    ...days.map((item) => ({ key: item.date, empty: false as const, ...item })),
  ];

  return (
    <div>
      <div className="mb-2 grid grid-cols-7 gap-2 text-center text-[11px] text-muted-foreground">
        {WEEKDAYS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-2" role="img" aria-label="Daily spending heatmap for the selected month">
        {cells.map((cell) => {
          if (cell.empty) {
            return <div key={cell.key} className="aspect-square" />;
          }
          const date = new Date(`${cell.date}T00:00:00Z`);
          const weekend = date.getUTCDay() === 0 || date.getUTCDay() === 6;
          const level = intensity(cell.amount, max);
          return (
            <div
              key={cell.key}
              title={`${cell.date}: ${format(cell.amount)}`}
              className={cn(
                "flex aspect-square items-center justify-center rounded-lg text-[11px] tabular",
                LEVEL_CLASS[level],
                weekend ? "ring-1 ring-border" : "",
                cell.date === todayKey ? "outline outline-2 outline-offset-1 outline-primary" : "",
              )}
            >
              {cell.day}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1 text-[11px] text-muted-foreground">
        <span>Less</span>
        {LEVEL_CLASS.map((className, index) => (
          <span key={className} className={cn("h-3 w-3 rounded-sm", className)} aria-label={`Level ${index}`} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
