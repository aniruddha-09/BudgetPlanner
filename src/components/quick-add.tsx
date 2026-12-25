"use client";

import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SourceBadge } from "@/components/source-badge";

type Category = { id: string; name: string; type: "INCOME" | "EXPENSE" };

type Draft = {
  amount: number;
  type: "INCOME" | "EXPENSE";
  categoryId: string;
  categoryName: string;
  merchant: string | null;
  date: string;
  note: string;
  source: "model" | "fallback";
  confidence: number;
};

export function QuickAdd({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}) {
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function parsePhrase(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const [parseRes, catRes] = await Promise.all([
        fetch("/api/ai/quick-add", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        }),
        fetch("/api/categories"),
      ]);
      const payload = await parseRes.json();
      if (!parseRes.ok) throw new Error(payload.error ?? "Could not parse that phrase");
      const cats = await catRes.json();
      setCategories(cats.items);
      setDraft(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not parse that phrase");
    } finally {
      setPending(false);
    }
  }

  async function saveDraft() {
    if (!draft) return;
    setPending(true);
    const response = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: draft.type,
        amount: draft.amount,
        date: draft.date,
        categoryId: draft.categoryId,
        note: draft.note,
      }),
    });
    const payload = await response.json();
    setPending(false);
    if (!response.ok) {
      toast.error(payload.error ?? "Could not save the transaction");
      return;
    }
    toast.success("Transaction added");
    setDraft(null);
    setText("");
    onOpenChange(false);
    onSaved?.();
    window.dispatchEvent(new Event("budgetplanner:refresh"));
  }

  return (
    <Modal
      title="Quick add"
      open={open}
      onClose={() => {
        onOpenChange(false);
        setDraft(null);
        setError(null);
      }}
    >
      <form className="space-y-3" onSubmit={parsePhrase}>
        <div>
          <Label htmlFor="quick-add-text">Describe the transaction</Label>
          <Input
            id="quick-add-text"
            data-testid="quick-add-input"
            placeholder='450 on swiggy yesterday'
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        <Button className="w-full" type="submit" disabled={pending || text.trim().length < 2}>
          {pending ? "Reading…" : "Preview"}
        </Button>
      </form>

      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}

      {draft ? (
        <div className="mt-4 space-y-3 rounded-2xl border border-border bg-muted/40 p-3" data-testid="quick-add-preview">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">Preview</p>
            <SourceBadge source={draft.source} />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <Label htmlFor="qa-amount">Amount</Label>
              <Input
                id="qa-amount"
                type="number"
                value={draft.amount}
                onChange={(event) => setDraft({ ...draft, amount: Number(event.target.value) })}
              />
            </div>
            <div>
              <Label htmlFor="qa-date">Date</Label>
              <Input
                id="qa-date"
                type="date"
                value={draft.date}
                onChange={(event) => setDraft({ ...draft, date: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="qa-type">Type</Label>
              <Select
                id="qa-type"
                value={draft.type}
                onChange={(event) => setDraft({ ...draft, type: event.target.value as Draft["type"] })}
              >
                <option value="EXPENSE">Expense</option>
                <option value="INCOME">Income</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="qa-category">Category</Label>
              <Select
                id="qa-category"
                value={draft.categoryId}
                onChange={(event) => setDraft({ ...draft, categoryId: event.target.value })}
              >
                {categories
                  .filter((category) => category.type === draft.type)
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="qa-note">Note</Label>
            <Input
              id="qa-note"
              value={draft.note}
              onChange={(event) => setDraft({ ...draft, note: event.target.value })}
            />
          </div>
          <Button className="w-full" type="button" onClick={() => void saveDraft()} disabled={pending}>
            Save transaction
          </Button>
        </div>
      ) : null}
    </Modal>
  );
}
