import { type Page, expect } from "@playwright/test";

export class DashboardPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/dashboard");
    await expect(this.page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  }

  async totals() {
    return {
      income: await this.page.getByTestId("total-income").innerText(),
      spent: await this.page.getByTestId("total-spent").innerText(),
      remaining: await this.page.getByTestId("total-remaining").innerText(),
      savingsRate: await this.page.getByTestId("savings-rate").innerText(),
    };
  }
}
