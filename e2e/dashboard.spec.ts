import { test, expect } from "@playwright/test";
import { AuthPage } from "./pages/auth.page";
import { DashboardPage } from "./pages/dashboard.page";
import { formatINR } from "../src/lib/money";

test("shows budget alerts and seeded dashboard totals", async ({ page }) => {
  const auth = new AuthPage(page);
  await auth.login("demo@budgetplanner.app", "Demo@1234");
  await auth.expectDashboard();

  const dashboard = new DashboardPage(page);
  await dashboard.goto();
  await expect(page.getByTestId("budget-alerts")).toContainText("Groceries");
  await expect(page.getByTestId("budget-alerts")).toContainText("Over budget");

  const response = await page.request.get("/api/dashboard");
  expect(response.ok()).toBeTruthy();
  const payload = await response.json();
  const totals = await dashboard.totals();

  expect(totals.income).toBe(formatINR(payload.totals.income));
  expect(totals.spent).toBe(formatINR(payload.totals.spent));
  expect(totals.remaining).toBe(formatINR(payload.totals.remaining));
  expect(totals.savingsRate).toBe(`${payload.totals.savingsRate.toFixed(1)}%`);
});
