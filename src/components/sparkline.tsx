"use client";

export function Sparkline({
  values,
  positive,
}: {
  values: number[];
  positive: boolean;
}) {
  const width = 160;
  const height = 40;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = Math.max(max - min, 1);
  const points = values.map((value, index) => {
    const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width;
    const y = height - ((value - min) / range) * (height - 6) - 3;
    return { x, y };
  });
  const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;
  const color = positive ? "var(--success)" : "var(--danger)";
  const last = points[points.length - 1];
  const gradientId = `spark-${positive ? "up" : "down"}-${values.join("-")}`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mt-4 h-10 w-full" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      {last ? <circle cx={last.x} cy={last.y} r="2.6" fill={color} /> : null}
    </svg>
  );
}
