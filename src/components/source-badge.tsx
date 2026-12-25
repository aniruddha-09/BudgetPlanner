import { Badge } from "@/components/ui/badge";

export function SourceBadge({ source }: { source: "model" | "fallback" | string }) {
  const live = source === "model";
  return (
    <Badge tone={live ? "success" : "neutral"} className="whitespace-nowrap uppercase tracking-wide">
      {live ? "AI" : "Offline insights"}
    </Badge>
  );
}
