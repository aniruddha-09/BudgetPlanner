import { test, expect } from "@playwright/test";
import { AuthPage } from "./pages/auth.page";

test.describe("authentication", () => {
  test("redirects protected routes to login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("signs up, signs out, and signs back in", async ({ page }) => {
    const auth = new AuthPage(page);
    const email = `e2e-${Date.now()}@example.com`;
    await auth.signup("E2E User", email, "Password@123");
    await auth.completeOnboarding();
    await auth.logout();
    await auth.login(email, "Password@123");
    await auth.expectDashboard();
  });

  test("signs in with the demo account", async ({ page }) => {
    const auth = new AuthPage(page);
    await auth.login("demo@budgetplanner.app", "Demo@1234");
    await auth.expectDashboard();
  });
});
