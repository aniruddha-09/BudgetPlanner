import { test } from "@playwright/test";
import { AuthPage } from "./pages/auth.page";
import { TransactionsPage } from "./pages/transactions.page";

test("creates, edits, and deletes a transaction", async ({ page }) => {
  const auth = new AuthPage(page);
  const email = `tx-${Date.now()}@example.com`;
  await auth.signup("Txn User", email, "Password@123");
  await auth.completeOnboarding();

  const transactions = new TransactionsPage(page);
  await transactions.goto();
  await transactions.addExpense("349.50", "Metro card top-up");
  await transactions.editNote("Metro card top-up", "Metro recharge");
  await transactions.deleteNote("Metro recharge");
});
