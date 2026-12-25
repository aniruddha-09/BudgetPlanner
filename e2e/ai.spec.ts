import { test, expect } from "@playwright/test";
import { AuthPage } from "./pages/auth.page";

test("opens the assistant and saves a quick-add preview", async ({ page }) => {
  const auth = new AuthPage(page);
  await auth.login("demo@budgetplanner.app", "Demo@1234");
  await auth.expectDashboard();

  await page.getByTestId("assistant-button").click();
  await expect(page.getByTestId("assistant-panel")).toBeVisible();
  await expect(page.getByText("Where did I overspend this month?")).toBeVisible();
  await page.getByRole("button", { name: "Where did I overspend this month?" }).click();
  await expect(page.getByTestId("assistant-panel")).toContainText(/Groceries|Shopping|over budget/i);
  await page.getByTestId("assistant-panel").getByRole("button", { name: "Close assistant" }).click();

  await page.getByTestId("quick-add-button").click();
  await page.getByTestId("quick-add-input").fill("450 on swiggy yesterday");
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByTestId("quick-add-preview")).toBeVisible();
  await expect(page.getByLabel("Amount")).toHaveValue("450");
  await page.getByRole("button", { name: "Save transaction" }).click();
  await page.goto("/transactions");
  await expect(page.getByText("swiggy", { exact: false }).first()).toBeVisible();
});
