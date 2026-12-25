"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

const ACTIONS = [
  { href: "/dashboard", label: "Go to dashboard" },
  { href: "/transactions", label: "Go to transactions" },
  { href: "/transactions?new=1", label: "Add transaction" },
  { href: "/budgets", label: "Go to budgets" },
  { href: "/recurring", label: "Go to recurring" },
  { href: "/categories", label: "Go to categories" },
  { href: "/settings", label: "Go to settings" },
];

export function CommandPalette({
  open,
  onOpenChange,
  onAssistant,
  onQuickAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAssistant?: () => void;
  onQuickAdd?: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
      if (event.key === "Escape") onOpenChange(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const items = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const extras = [
      onAssistant ? { href: "assistant", label: "Open smart assistant" } : null,
      onQuickAdd ? { href: "quick-add", label: "Quick add from a phrase" } : null,
    ].filter((item): item is { href: string; label: string } => Boolean(item));
    const filtered = [...extras, ...ACTIONS].filter((item) => item.label.toLowerCase().includes(needle));
    if (needle) {
      filtered.unshift({
        href: `/transactions?search=${encodeURIComponent(query.trim())}`,
        label: `Search transactions for “${query.trim()}”`,
      });
    }
    return filtered;
  }, [query, onAssistant, onQuickAdd]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[12vh]">
      <button className="absolute inset-0" aria-label="Close command palette" onClick={() => onOpenChange(false)} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search pages or transactions"
            className="h-12 w-full bg-transparent text-sm outline-none"
            aria-label="Search pages or transactions"
          />
        </div>
        <ul className="max-h-72 overflow-y-auto p-2">
          {items.map((item) => (
            <li key={item.href + item.label}>
              <button
                type="button"
                className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-muted"
                onClick={() => {
                  onOpenChange(false);
                  setQuery("");
                  if (item.href === "assistant") {
                    onAssistant?.();
                    return;
                  }
                  if (item.href === "quick-add") {
                    onQuickAdd?.();
                    return;
                  }
                  router.push(item.href);
                }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
