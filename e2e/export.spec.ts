import { test, expect } from "@playwright/test";
import { AuthPage } from "./pages/auth.page";
import { TransactionsPage } from "./pages/transactions.page";
import { readFile } from "node:fs/promises";

test("exports transactions as CSV", async ({ page }) => {
  const auth = new AuthPage(page);
  await auth.login("demo@budgetplanner.app", "Demo@1234");
  await auth.expectDashboard();
  const transactions = new TransactionsPage(page);
  await transactions.goto();
  const download = await transactions.exportCsv();
  expect(download.suggestedFilename()).toBe("transactions.csv");
  const path = await download.path();
  const contents = await readFile(path!, "utf8");
  expect(contents.split("\n")[0]).toBe("Date,Type,Category,Amount,Note");
  expect(contents).toContain("Salary");
});
