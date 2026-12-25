"use client";

import { useCurrency } from "@/components/currency-provider";

export function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string }[];
  label?: string;
}) {
  const { format } = useCurrency();
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-xl border border-border bg-card/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      {label ? <p className="mb-1 font-medium">{label}</p> : null}
      <div className="space-y-1">
        {payload.map((item) => (
          <p key={item.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-muted-foreground">
              <span className="h-2 w-2 rounded-full" style={{ background: item.color }} />
              {item.name}
            </span>
            <span className="tabular font-medium">{format(item.value ?? 0)}</span>
          </p>
        ))}
      </div>
    </div>
  );
}
