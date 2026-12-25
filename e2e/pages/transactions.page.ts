import { type Page, expect } from "@playwright/test";

export class TransactionsPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/transactions");
    await expect(this.page.getByRole("heading", { name: "Transactions" })).toBeVisible();
  }

  async addExpense(amount: string, note: string) {
    await this.page.getByRole("button", { name: "Add transaction" }).first().click();
    await this.page.getByLabel("Amount").fill(amount);
    await this.page.getByLabel("Note").fill(note);
    await this.page.getByRole("button", { name: "Add transaction" }).last().click();
    await expect(this.page.getByText(note)).toBeVisible();
  }

  async editNote(currentNote: string, nextNote: string) {
    const row = this.page.getByRole("row", { name: new RegExp(currentNote) });
    await row.getByRole("button", { name: "Edit" }).click();
    await this.page.getByLabel("Note").fill(nextNote);
    await this.page.getByRole("button", { name: "Save changes" }).click();
    await expect(this.page.getByText(nextNote)).toBeVisible();
  }

  async deleteNote(note: string) {
    const row = this.page.getByRole("row", { name: new RegExp(note) });
    await row.getByRole("button", { name: "Delete" }).click();
    await expect(this.page.getByText(note)).toHaveCount(0);
  }

  async exportCsv() {
    const downloadPromise = this.page.waitForEvent("download");
    await this.page.getByRole("button", { name: "Export CSV" }).click();
    return downloadPromise;
  }
}
