import { describe, expect, it } from "vitest";
import { ApiSession } from "./helpers";

describe("assistant and settings", () => {
  it("rejects unauthenticated assistant requests", async () => {
    const session = new ApiSession();
    const chat = await session.request("/api/assistant/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "Where did I overspend?" }),
    });
    expect(chat.status).toBe(401);
  });

  it("lets a new user finish setup, switch currency, and ask the assistant", async () => {
    const session = new ApiSession();
    const email = `setup-${Date.now()}@example.com`;
    const signup = await session.signup("setup", email, "Password@123");
    expect(signup.ok).toBe(true);
    const login = await session.login(email, "Password@123");
    expect([200, 302]).toContain(login.status);

    const before = await session.request("/api/settings");
    const prefs = (await before.json()) as { onboardingCompleted: boolean };
    expect(prefs.onboardingCompleted).toBe(false);

    const onboard = await session.request("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Setup User",
        currency: "USD",
        monthlyIncomeTarget: 4000,
        savingsGoalPercent: 25,
        pack: "personal",
      }),
    });
    expect(onboard.status).toBe(200);

    const after = await session.request("/api/settings");
    const saved = (await after.json()) as { currency: string; onboardingCompleted: boolean };
    expect(saved.currency).toBe("USD");
    expect(saved.onboardingCompleted).toBe(true);

    const parsed = await session.request("/api/assistant/quick-add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "45.50 on swiggy yesterday" }),
    });
    expect(parsed.status).toBe(200);

    const chat = await session.request("/api/assistant/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "How can I save 200 next month?" }),
    });
    expect(chat.status).toBe(200);
    const answer = (await chat.json()) as { text: string };
    expect(answer.text.length).toBeGreaterThan(10);
  });
});
