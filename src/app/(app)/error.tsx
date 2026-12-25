"use client";

export default function ErrorState({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted-foreground">The page could not be loaded. Try again.</p>
      <button className="mt-4 text-sm font-medium text-primary" onClick={reset} type="button">
        Retry
      </button>
    </div>
  );
}
