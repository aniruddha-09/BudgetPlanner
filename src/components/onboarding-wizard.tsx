"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import { CATEGORY_PACKS, type CategoryPackId } from "@/lib/category-packs";

type DraftCategory = {
  name: string;
  type: "INCOME" | "EXPENSE";
  color: string;
  icon: string;
};

export function OnboardingWizard({ defaultName, completed }: { defaultName: string; completed: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [name, setName] = useState(defaultName);
  const [currency, setCurrency] = useState("INR");
  const [incomeTarget, setIncomeTarget] = useState("");
  const [savingsGoal, setSavingsGoal] = useState("20");
  const [pack, setPack] = useState<CategoryPackId>("personal");
  const [categories, setCategories] = useState<DraftCategory[]>([...CATEGORY_PACKS.personal]);
  const [budgets, setBudgets] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const expenseCategories = useMemo(
    () => categories.filter((category) => category.type === "EXPENSE"),
    [categories],
  );

  function applyPack(next: CategoryPackId) {
    setPack(next);
    setCategories([...CATEGORY_PACKS[next]]);
  }

  async function finish() {
    setPending(true);
    setError(null);
    const response = await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        currency,
        monthlyIncomeTarget: incomeTarget ? Number(incomeTarget) : null,
        savingsGoalPercent: Number(savingsGoal),
        pack,
        categories,
        budgets: Object.entries(budgets)
          .filter(([, amount]) => Number(amount) > 0)
          .map(([categoryName, amount]) => ({ categoryName, amount: Number(amount) })),
      }),
    });
    const payload = await response.json();
    setPending(false);
    if (!response.ok) {
      setError(payload.error ?? "Could not save setup");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-4 py-10">
      <p className="text-sm font-medium text-primary">BudgetPlanner</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">
        {completed ? "Update your workspace" : "Set up your workspace"}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">Step {step} of 3</p>

      {step === 1 ? (
        <div className="mt-6 space-y-4">
          <div>
            <Label htmlFor="setup-name">Display name</Label>
            <Input id="setup-name" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="setup-currency">Currency</Label>
            <Select id="setup-currency" value={currency} onChange={(event) => setCurrency(event.target.value)}>
              {SUPPORTED_CURRENCIES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.symbol} {item.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="setup-income">Monthly income target</Label>
            <Input id="setup-income" type="number" value={incomeTarget} onChange={(event) => setIncomeTarget(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="setup-goal">Monthly savings goal (%)</Label>
            <Input id="setup-goal" type="number" value={savingsGoal} onChange={(event) => setSavingsGoal(event.target.value)} />
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            {(["blank", "personal", "student"] as CategoryPackId[]).map((item) => (
              <Button key={item} type="button" variant={pack === item ? "default" : "outline"} onClick={() => applyPack(item)}>
                {item === "blank" ? "Start completely blank" : item === "personal" ? "Personal / salaried" : "Student"}
              </Button>
            ))}
          </div>
          <ul className="space-y-2">
            {categories.map((category, index) => (
              <li key={`${category.name}-${index}`} className="grid gap-2 rounded-xl border border-border p-3 sm:grid-cols-[1fr_120px_80px_auto]">
                <Input
                  value={category.name}
                  onChange={(event) =>
                    setCategories((current) =>
                      current.map((item, itemIndex) => (itemIndex === index ? { ...item, name: event.target.value } : item)),
                    )
                  }
                />
                <Select
                  value={category.type}
                  onChange={(event) =>
                    setCategories((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, type: event.target.value as DraftCategory["type"] } : item,
                      ),
                    )
                  }
                >
                  <option value="EXPENSE">Expense</option>
                  <option value="INCOME">Income</option>
                </Select>
                <Input
                  type="color"
                  value={category.color}
                  onChange={(event) =>
                    setCategories((current) =>
                      current.map((item, itemIndex) => (itemIndex === index ? { ...item, color: event.target.value } : item)),
                    )
                  }
                />
                <Button type="button" variant="ghost" onClick={() => setCategories((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setCategories((current) => [...current, { name: "New category", type: "EXPENSE", color: "#0f766e", icon: "circle-ellipsis" }])
            }
          >
            Add category
          </Button>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="mt-6 space-y-3">
          <p className="text-sm text-muted-foreground">Optional monthly limits for expense categories. You can skip this step.</p>
          {expenseCategories.length === 0 ? <p className="text-sm">No expense categories yet.</p> : null}
          {expenseCategories.map((category) => (
            <div key={category.name}>
              <Label htmlFor={`budget-${category.name}`}>{category.name}</Label>
              <Input
                id={`budget-${category.name}`}
                type="number"
                value={budgets[category.name] ?? ""}
                onChange={(event) => setBudgets((current) => ({ ...current, [category.name]: event.target.value }))}
              />
            </div>
          ))}
        </div>
      ) : null}

      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}

      <div className="mt-6 flex justify-between">
        <Button type="button" variant="outline" disabled={step === 1} onClick={() => setStep((value) => value - 1)}>
          Back
        </Button>
        {step < 3 ? (
          <Button type="button" onClick={() => setStep((value) => value + 1)}>
            Continue
          </Button>
        ) : (
          <Button type="button" onClick={() => void finish()} disabled={pending}>
            {pending ? "Saving…" : "Finish setup"}
          </Button>
        )}
      </div>
    </div>
  );
}
