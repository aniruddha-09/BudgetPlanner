import { describe, expect, it } from "vitest";
import { ApiSession, createSignedInUser } from "./helpers";

describe("API auth scoping", () => {
  it("rejects unauthenticated access to transactions", async () => {
    const session = new ApiSession();
    const response = await session.request("/api/transactions");
    expect(response.status).toBe(401);
  });

  it("prevents user A from reading or changing user B data", async () => {
    const userA = await createSignedInUser("alpha");
    const userB = await createSignedInUser("bravo");

    const categoriesB = await userB.session.request("/api/categories");
    const categoryPayload = (await categoriesB.json()) as {
      items: { id: string; type: string; name: string }[];
    };
    const expenseCategory = categoryPayload.items.find((item) => item.type === "EXPENSE");
    expect(expenseCategory).toBeTruthy();

    const created = await userB.session.request("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "EXPENSE",
        amount: 499,
        date: "2026-12-10",
        categoryId: expenseCategory!.id,
        note: "Private B expense",
      }),
    });
    expect(created.status).toBe(201);
    const transaction = (await created.json()) as { id: string };

    const read = await userA.session.request(`/api/transactions/${transaction.id}`);
    expect(read.status).toBe(404);

    const update = await userA.session.request(`/api/transactions/${transaction.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "EXPENSE",
        amount: 1,
        date: "2026-12-10",
        categoryId: expenseCategory!.id,
        note: "Hijacked",
      }),
    });
    expect(update.status).toBe(404);

    const remove = await userA.session.request(`/api/transactions/${transaction.id}`, {
      method: "DELETE",
    });
    expect(remove.status).toBe(404);

    const listA = await userA.session.request("/api/transactions?search=Private");
    const listPayload = (await listA.json()) as { items: { note: string | null }[] };
    expect(listPayload.items.some((item) => item.note === "Private B expense")).toBe(false);

    const stillThere = await userB.session.request(`/api/transactions/${transaction.id}`);
    expect(stillThere.status).toBe(200);
  });

  it("prevents user A from using user B categories or budgets", async () => {
    const userA = await createSignedInUser("charlie");
    const userB = await createSignedInUser("delta");

    const categoriesB = await userB.session.request("/api/categories");
    const categoryPayload = (await categoriesB.json()) as {
      items: { id: string; type: string }[];
    };
    const expenseCategory = categoryPayload.items.find((item) => item.type === "EXPENSE")!;

    const stolenTransaction = await userA.session.request("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "EXPENSE",
        amount: 200,
        date: "2026-12-11",
        categoryId: expenseCategory.id,
        note: "Should fail",
      }),
    });
    expect(stolenTransaction.status).toBe(400);

    const budgetB = await userB.session.request("/api/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId: expenseCategory.id,
        year: 2026,
        month: 12,
        amount: 3000,
      }),
    });
    expect(budgetB.status).toBe(201);
    const budget = (await budgetB.json()) as { id: string };

    const patchBudget = await userA.session.request(`/api/budgets/${budget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 10 }),
    });
    expect(patchBudget.status).toBe(404);

    const deleteCategory = await userA.session.request(`/api/categories/${expenseCategory.id}`, {
      method: "DELETE",
    });
    expect(deleteCategory.status).toBe(404);
  });
});
