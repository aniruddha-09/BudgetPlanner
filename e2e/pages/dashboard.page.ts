import { type Page, expect } from "@playwright/test";

export class DashboardPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/dashboard");
    await expect(this.page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
  }

  async totals() {
    await expect(this.page.getByTestId("total-income")).toBeVisible();
    await expect(this.page.getByTestId("insights-panel")).toBeVisible();
    await expect(this.page.getByTestId("budget-health")).toBeVisible();
    await this.page.waitForTimeout(800);
    return {
      income: await this.page.getByTestId("total-income").innerText(),
      spent: await this.page.getByTestId("total-spent").innerText(),
      remaining: await this.page.getByTestId("total-remaining").innerText(),
      savingsRate: await this.page.getByTestId("savings-rate").innerText(),
    };
  }
}
