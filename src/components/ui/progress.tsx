import { cn } from "@/lib/utils";

export function Progress({
  value,
  tone = "ok",
}: {
  value: number;
  tone?: "ok" | "warning" | "over";
}) {
  const width = Math.min(100, Math.max(0, value));
  const color =
    tone === "over" ? "bg-danger" : tone === "warning" ? "bg-warning" : "bg-primary";

  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
      <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${width}%` }} />
    </div>
  );
}
