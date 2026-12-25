import { test, expect } from "@playwright/test";
import { AuthPage } from "./pages/auth.page";

test("signs up, customizes currency, quick-adds, and asks the assistant", async ({ page }) => {
  const auth = new AuthPage(page);
  const email = `setup-${Date.now()}@example.com`;
  await auth.signup("Fresh User", email, "Password@123");
  await expect(page.getByRole("heading", { name: "Set up your workspace" })).toBeVisible();
  await page.getByLabel("Currency").selectOption("USD");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Finish setup" }).click();
  await auth.expectDashboard();
  await expect(page.getByText("No transactions yet")).toBeVisible();

  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByLabel("Currency")).toHaveValue("USD");

  await page.getByTestId("quick-add-button").click();
  await page.getByTestId("quick-add-input").fill("45.50 on swiggy yesterday");
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByTestId("quick-add-preview")).toBeVisible();
  await page.getByRole("button", { name: "Save transaction" }).click();

  await page.getByTestId("assistant-button").click();
  await page.getByRole("button", { name: "Where did I overspend this month?" }).click();
  await expect(page.getByTestId("assistant-panel")).toContainText(/budget|snapshot|Dining|spending/i);
});
