import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/owner";

// Drives Keuangan against the live database. Every write lands in two "E2E · " accounts made here;
// the owner's own accounts are only read. global-teardown deletes the accounts and their ledger rows.
test.skip(!!process.env.CI, "touches the live database; run locally with pnpm test:e2e");
test.describe.configure({ mode: "serial", timeout: 120_000 });
test.use({ viewport: { width: 1440, height: 1100 } });

const SLOW = { timeout: 30_000 };
const tag = Date.now().toString(36);
const A = `E2E · A ${tag}`;
const B = `E2E · B ${tag}`;

const card = (page: Page, name: string) => page.locator("section.card", { has: page.getByRole("heading", { name, exact: true }) });
const total = (page: Page, name: string) => card(page, name).locator(".card-header .money-amount");

/** Clicks until the dialog opens: on a freshly compiled dev page the first click can land before hydration. */
async function openDialog(page: Page, button: Locator, name: string) {
  const dialog = page.getByRole("dialog", { name });
  await expect(async () => {
    if (!(await dialog.isVisible())) await button.click();
    await expect(dialog).toBeVisible({ timeout: 2_000 });
  }).toPass(SLOW);
  return dialog;
}

const catat = (page: Page) => openDialog(page, page.getByRole("button", { name: "Catat transaksi" }).first(), "Catat transaksi");

async function move(page: Page, from: string, to: string, amount: string) {
  const dialog = await catat(page);
  await dialog.getByRole("button", { name: "Pindah" }).click();
  await dialog.getByLabel("Jumlah").fill(amount);
  await dialog.getByLabel("Dari").selectOption({ label: from });
  await dialog.getByLabel("Ke").selectOption({ label: to });
  await dialog.getByRole("button", { name: "Simpan" }).click();
  await expect(dialog).toHaveCount(0, SLOW);
}

test("two new accounts start with an empty Utama", async ({ ownerPage: page }) => {
  await page.goto("/me/money");
  for (const name of [A, B]) {
    const dialog = await openDialog(page, page.getByRole("button", { name: "Rekening baru" }), "Rekening baru");
    await dialog.getByLabel("Nama").fill(name);
    await dialog.getByRole("button", { name: "Simpan" }).click();
    await expect(total(page, name)).toHaveText("Rp 0", SLOW);
  }
});

test("an expense lowers the pocket and shows in history", async ({ ownerPage: page }) => {
  await page.goto("/me/money/pockets");
  const dialog = await catat(page);
  await dialog.getByLabel("Jumlah").fill("25rb");
  await expect(dialog.getByText("= Rp 25.000")).toBeVisible();
  await dialog.getByLabel("Kantong").selectOption({ label: `${A} · Utama` });
  await dialog.getByRole("button", { name: "Makan" }).click();
  await dialog.getByRole("button", { name: "Simpan" }).click();
  await expect(total(page, A)).toHaveText("−Rp 25.000", SLOW);

  await page.getByRole("link", { name: "Transaksi" }).click();
  await expect(page.getByRole("button", { name: new RegExp(`Makan.*${A} · Utama`) })).toBeVisible(SLOW);
});

test("a move across accounts changes both, and the grand total not at all", async ({ ownerPage: page }) => {
  await page.goto("/me/money/pockets");
  const grand = page.locator(".me-stat-value").first();
  const before = await grand.textContent();
  await move(page, `${A} · Utama`, `${B} · Utama`, "100.000");
  await expect(total(page, A)).toHaveText("−Rp 125.000", SLOW);
  await expect(total(page, B)).toHaveText("Rp 100.000");
  await expect(grand).toHaveText(before!);
});

test("editing one side of a move edits both", async ({ ownerPage: page }) => {
  await page.goto("/me/money/transactions");
  await page.getByRole("button", { name: new RegExp(`Pindah ke ${B} · Utama`) }).click();
  const dialog = page.getByRole("dialog", { name: "Ubah perpindahan" });
  await dialog.getByLabel("Jumlah").fill("70rb");
  await dialog.getByRole("button", { name: "Simpan" }).click();
  await expect(dialog).toHaveCount(0, SLOW);
  await page.goto("/me/money/pockets");
  await expect(total(page, A)).toHaveText("−Rp 95.000", SLOW);
  await expect(total(page, B)).toHaveText("Rp 70.000");
});

test("deleting a move removes both sides, and Undo brings both back", async ({ ownerPage: page }) => {
  await page.goto("/me/money/transactions");
  await page.getByRole("button", { name: new RegExp(`Pindah dari ${A} · Utama`) }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Hapus" }).click();
  await expect(page.getByText("Transaksi dihapus")).toBeVisible(SLOW);
  await page.goto("/me/money/pockets");
  await expect(total(page, B)).toHaveText("Rp 0", SLOW);
  await expect(total(page, A)).toHaveText("−Rp 25.000");

  await page.goto("/me/money/transactions");
  await page.getByRole("button", { name: new RegExp(`Pindah ke ${B} · Utama`) }).waitFor({ state: "detached", ...SLOW });
  const expense = page.getByRole("button", { name: new RegExp(`Makan.*${A} · Utama`) });
  await expense.click();
  await page.getByRole("dialog").getByRole("button", { name: "Hapus" }).click();
  await expect(expense).toHaveCount(0, SLOW);
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(expense).toBeVisible(SLOW);
  // The list updates before the server answers; reload to prove the restore was saved.
  await expect(async () => {
    await page.reload();
    await expect(expense).toBeVisible({ timeout: 5_000 });
  }).toPass(SLOW);
});

test("a pocket with money cannot be archived until it is emptied into Utama", async ({ ownerPage: page }) => {
  await page.goto("/me/money/pockets");
  const dialog = await openDialog(page, card(page, A).getByRole("button", { name: "Kantong baru" }), "Kantong baru");
  await dialog.getByLabel("Nama").fill("Makan");
  await dialog.getByRole("button", { name: "Simpan" }).click();
  await expect(card(page, A).getByText("Makan")).toBeVisible(SLOW);
  await move(page, `${A} · Utama`, `${A} · Makan`, "10rb");
  await expect(card(page, A).locator(".money-pocket", { hasText: "Makan" }).locator(".money-amount")).toHaveText("Rp 10.000", SLOW);

  const archive = async () => {
    await card(page, A).getByRole("button", { name: "Ubah Makan" }).click();
    await page.getByRole("dialog", { name: "Ubah kantong" }).getByRole("button", { name: "Arsipkan" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Arsipkan" }).click();
  };
  await archive();
  await expect(page.getByText("Kosongkan kantong dulu")).toBeVisible(SLOW);
  await page.getByRole("button", { name: "Pindahkan ke Utama" }).click();
  const back = page.getByRole("dialog", { name: "Catat transaksi" });
  await expect(back.getByLabel("Jumlah")).toHaveValue("10.000");
  await back.getByRole("button", { name: "Simpan" }).click();
  await expect(back).toHaveCount(0, SLOW);

  await archive();
  await expect(card(page, A).getByText("Makan")).toHaveCount(0, SLOW);
  await expect(total(page, A)).toHaveText("−Rp 25.000");
});

test("phones: Kantong, Transaksi and Catat fit 360px without sideways scrolling", async ({ ownerPage: page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.goto("/me/money/pockets");
  await expect(total(page, A)).toBeVisible(SLOW);
  expect(await overflow()).toBe(0);
  await page.goto("/me/money/transactions");
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible(SLOW);
  expect(await overflow()).toBe(0);
  await page.getByRole("button", { name: "Catat transaksi" }).click();
  await expect(page.getByRole("dialog", { name: "Catat transaksi" })).toBeVisible();
  expect(await overflow()).toBe(0);
});
