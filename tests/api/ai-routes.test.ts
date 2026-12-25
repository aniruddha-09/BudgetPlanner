import { describe, expect, it } from "vitest";
import { ApiSession, createSignedInUser } from "./helpers";

describe("AI route auth and limits", () => {
  it("rejects unauthenticated AI requests", async () => {
    const session = new ApiSession();
    const chat = await session.request("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [] }),
    });
    const quickAdd = await session.request("/api/ai/quick-add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "450 on swiggy yesterday" }),
    });
    expect(chat.status).toBe(401);
    expect(quickAdd.status).toBe(401);
  });

  it("parses a phrase for the signed-in user and rate-limits bursts", async () => {
    const user = await createSignedInUser("ai");
    const parsed = await user.session.request("/api/ai/quick-add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "450 on swiggy yesterday" }),
    });
    expect(parsed.status).toBe(200);
    const draft = (await parsed.json()) as { amount: number; categoryName: string };
    expect(draft.amount).toBe(450);
    expect(draft.categoryName).toBe("Dining");

    let limited = false;
    for (let index = 0; index < 30; index += 1) {
      const response = await user.session.request("/api/ai/suggest-category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "swiggy dinner", type: "EXPENSE" }),
      });
      if (response.status === 429) {
        limited = true;
        break;
      }
    }
    expect(limited).toBe(true);
  });
});
