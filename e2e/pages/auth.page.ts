import { type Page, expect } from "@playwright/test";

export class AuthPage {
  constructor(private readonly page: Page) {}

  async gotoLogin() {
    await this.page.goto("/login");
  }

  async gotoSignup() {
    await this.page.goto("/signup");
  }

  async login(email: string, password: string) {
    await this.gotoLogin();
    await this.page.getByLabel("Email").fill(email);
    await this.page.getByLabel("Password").fill(password);
    await this.page.getByRole("button", { name: "Sign in" }).click();
  }

  async signup(name: string, email: string, password: string) {
    await this.gotoSignup();
    await this.page.getByLabel("Name").fill(name);
    await this.page.getByLabel("Email").fill(email);
    await this.page.getByLabel("Password").fill(password);
    await this.page.getByRole("button", { name: "Create account" }).click();
  }

  async completeOnboarding() {
    await expect(this.page).toHaveURL(/\/onboarding/);
    await this.page.getByRole("button", { name: "Continue" }).click();
    await this.page.getByRole("button", { name: "Continue" }).click();
    await this.page.getByRole("button", { name: "Finish setup" }).click();
    await this.expectDashboard();
  }

  async expectDashboard() {
    await expect(this.page).toHaveURL(/\/dashboard/);
    await expect(this.page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
  }

  async logout() {
    await this.page.getByRole("button", { name: "Log out" }).click();
    await expect(this.page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  }
}
