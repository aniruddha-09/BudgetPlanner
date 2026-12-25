"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { CardHeader } from "@/components/ui/card-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceBadge } from "@/components/source-badge";

type Briefing = {
  month: string;
  insights: string[];
  tip: string;
  source: "model" | "fallback";
};

export function MonthlyBriefing({ month }: { month: string }) {
  const [data, setData] = useState<Briefing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load(regenerate = false) {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(regenerate ? "/api/ai/briefing" : `/api/ai/briefing?month=${month}`, {
        method: regenerate ? "POST" : "GET",
        headers: regenerate ? { "Content-Type": "application/json" } : undefined,
        body: regenerate ? JSON.stringify({ month, regenerate: true }) : undefined,
      });
      if (!response.ok) throw new Error("Could not load the monthly briefing");
      setData(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the monthly briefing");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/ai/briefing?month=${month}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load the monthly briefing");
        return response.json();
      })
      .then((payload: Briefing) => {
        if (!cancelled) {
          setData(payload);
          setError(null);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [month]);

  return (
    <Card data-testid="monthly-briefing">
      <CardHeader
        title="Monthly briefing"
        description="Three or four signals from this month, plus one next step."
        action={
          <div className="flex items-center gap-2">
            {data ? <SourceBadge source={data.source} /> : null}
            <Button type="button" variant="outline" size="sm" onClick={() => void load(true)} disabled={loading}>
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate
            </Button>
          </div>
        }
      />
      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-4/6" />
          <Skeleton className="h-4 w-3/6" />
        </div>
      ) : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {data && !loading ? (
        <div className="space-y-3">
          <ul className="space-y-2 text-sm leading-6">
            {data.insights.map((insight) => (
              <li key={insight} className="rounded-xl bg-muted/60 px-3 py-2">
                {insight}
              </li>
            ))}
          </ul>
          <p className="rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-sm">
            <span className="font-medium">Tip: </span>
            {data.tip}
          </p>
        </div>
      ) : null}
    </Card>
  );
}
