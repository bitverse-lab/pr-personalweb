import type { Page } from "@playwright/test";
import { expect, test } from "./support/owner";

// Drives Tasks against the live database. Every task is titled "E2E · …";
// global-teardown sweeps anything a failed run leaves.
test.skip(!!process.env.CI, "touches the live database; run locally with pnpm test:e2e");
test.describe.configure({ mode: "serial", timeout: 120_000 });

const SLOW = { timeout: 30_000 };
const tag = Date.now().toString(36);
const title = `E2E · Call ${tag}`;

const row = (page: Page, name: string) => page.locator(".task-row").filter({ has: page.getByText(name, { exact: true }) });

test("smart capture reads date, tag and priority from one line", async ({ ownerPage: page }) => {
  await page.goto("/me/tasks");
  const input = page.getByLabel("Tugas baru");
  await input.fill(`${title} tomorrow #e2e !high`);
  const chips = page.locator(".task-chips");
  await expect(chips.getByRole("button", { name: /Besok/ })).toBeVisible();
  await expect(chips.getByRole("button", { name: /Tinggi/ })).toBeVisible();
  await input.press("Enter");

  const tomorrow = page.locator("#group-tomorrow");
  await expect(row(page, title)).toBeVisible(SLOW);
  await expect(tomorrow.getByText(title, { exact: true })).toBeVisible();
  await expect(row(page, title).getByText("Tinggi")).toBeVisible();
  await expect(row(page, title).getByRole("link", { name: "#e2e" })).toBeVisible();
});

test("a rejected reading goes back into the title", async ({ ownerPage: page }) => {
  await page.goto("/me/tasks");
  const input = page.getByLabel("Tugas baru");
  await input.fill(`E2E · Next ${tag} friday #e2e`);
  // The date chip's label depends on today (weekday, "Besok", or a date), so find it by role.
  await page.locator('.task-chip[title^="Bukan tanggal"]').click();
  await input.press("Enter");
  await expect(row(page, `E2E · Next ${tag} friday`)).toBeVisible(SLOW);
});

test("the due date reschedules from the row, with undo", async ({ ownerPage: page }) => {
  await page.goto("/me/tasks");
  await row(page, title).getByRole("button", { name: /Ubah tenggat/ }).click();
  await page.getByRole("menuitem", { name: /^Hari ini/ }).click();
  await expect(page.locator("#group-today").getByText(title, { exact: true })).toBeVisible(SLOW);

  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(page.locator("#group-tomorrow").getByText(title, { exact: true })).toBeVisible(SLOW);
});

test("completing a task can be undone", async ({ ownerPage: page }) => {
  await page.goto("/me/tasks");
  await row(page, title).getByRole("checkbox").check();
  await expect(row(page, title)).toHaveClass(/is-done/);
  await page.getByRole("button", { name: "Urungkan" }).click();
  // The row un-ticks before the server has it; wait for the server's answer so the next
  // navigation cannot cut the reopen short.
  await expect(page.getByText("Tugas dibuka lagi")).toBeVisible(SLOW);
  await expect(row(page, title).getByRole("checkbox")).not.toBeChecked(SLOW);
  await expect(page.locator("#group-tomorrow").getByText(title, { exact: true })).toBeVisible(SLOW);
});

test("the title opens the details panel; Escape closes it", async ({ ownerPage: page }) => {
  await page.goto("/me/tasks");
  await row(page, title).getByRole("button", { name: title, exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Detail tugas" });
  await expect(panel.getByLabel("Judul")).toHaveValue(title);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
});

test("sidebar lists and tags filter the list; adding under Tomorrow dates it tomorrow", async ({ ownerPage: page }) => {
  const later = `E2E · Inline ${tag}`;
  await page.goto("/me/tasks?tag=e2e");
  await expect(page.locator(".task-head-title")).toHaveText("Semua tugas · #e2e");
  await expect(row(page, title)).toBeVisible(SLOW);

  // The capture task is due tomorrow: Upcoming has it, Today does not.
  await page.getByRole("link", { name: /^Mendatang/ }).click();
  await expect(page.locator(".task-head-title")).toHaveText("Mendatang · #e2e", SLOW);
  await expect(row(page, title)).toBeVisible(SLOW);
  await page.getByRole("button", { name: "Tambah tugas ke Besok" }).click();
  const inline = page.locator("#task-add-tomorrow");
  await inline.fill(later);
  await inline.press("Enter");
  await expect(page.locator("#group-tomorrow").getByText(later, { exact: true })).toBeVisible(SLOW);
  // It kept the tag being viewed.
  await expect(row(page, later).getByRole("link", { name: "#e2e" })).toBeVisible();

  await page.getByRole("link", { name: /^Hari ini/ }).click();
  await expect(page.locator(".task-head-title")).toHaveText("Hari ini · #e2e", SLOW);
  await expect(row(page, title)).toHaveCount(0);
});

test("editing can clear the due date and priority", async ({ ownerPage: page }) => {
  await page.goto("/me/tasks");
  const r = row(page, title);
  await r.hover();
  await r.getByRole("button", { name: "Ubah tugas" }).click();
  const panel = page.getByRole("complementary", { name: "Detail tugas" });
  await panel.getByLabel("Tenggat").fill("");
  await panel.getByLabel("Prioritas").selectOption("");
  await panel.getByRole("button", { name: "Simpan" }).click();
  await expect(page.locator("#group-nodate").getByText(title, { exact: true })).toBeVisible(SLOW);
  await expect(row(page, title).getByText("Tinggi")).toHaveCount(0);
});

test("board: drag a card to In progress, then undo", async ({ ownerPage: page }) => {
  // Filtered to this run's task, so a drag can only ever touch test data (never a real task),
  // and the card sits at the top with no scrolling (smooth scroll would skew the coordinates).
  await page.goto(`/me/tasks?view=board&q=${encodeURIComponent(title)}`);
  const card = page.locator(".task-card").filter({ has: page.getByText(title, { exact: true }) });
  await expect(page.locator(".task-col--todo").getByText(title, { exact: true })).toBeVisible(SLOW);

  await expect(page.locator(".task-card")).toHaveCount(1);
  const from = (await card.locator(".task-card-grip").boundingBox())!;
  const to = (await page.locator(".task-col--in_progress").boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 20, { steps: 4 });
  // Same height as the card: the in-progress column is on screen there too.
  await page.mouse.move(to.x + to.width / 2, from.y + 10, { steps: 12 });
  await page.mouse.up();

  await expect(page.locator(".task-col--in_progress").getByText(title, { exact: true })).toBeVisible(SLOW);
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(page.locator(".task-col--todo").getByText(title, { exact: true })).toBeVisible(SLOW);
  // The board updates before the server does; reload to prove the undo was actually saved.
  await expect(async () => {
    await page.reload();
    await expect(page.locator(".task-col--todo").getByText(title, { exact: true })).toBeVisible({ timeout: 5_000 });
  }).toPass(SLOW);
});

test("a repeating task comes back on its next day when ticked off, and Undo takes that back", async ({ ownerPage: page }) => {
  const habit = `E2E · Stretch ${tag}`;
  await page.goto("/me/tasks");
  const input = page.getByLabel("Tugas baru");
  await input.fill(`${habit} daily`);
  await expect(page.locator(".task-chips").getByRole("button", { name: /Setiap hari/ })).toBeVisible();
  await input.press("Enter");
  const today = page.locator("#group-today");
  await expect(today.locator(".task-row").filter({ hasText: habit }).getByText("Setiap hari")).toBeVisible(SLOW);

  await row(page, habit).first().getByRole("checkbox").check();
  const toast = page.getByText(/Selesai\. Berikutnya pada/);
  await expect(toast).toBeVisible(SLOW);
  await page.reload();
  await expect(page.locator("#group-tomorrow").getByText(habit, { exact: true })).toBeVisible(SLOW);
  // Done folds away by default.
  await page.locator("#group-done .task-group-fold").click();
  await expect(page.locator("#group-done").getByText(habit, { exact: true })).toBeVisible();

  // Un-ticking the finished one removes the occurrence it created.
  await page.locator("#group-done .task-row").filter({ hasText: habit }).getByRole("checkbox").uncheck();
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.locator("#group-tomorrow").getByText(habit, { exact: true })).toHaveCount(0, SLOW);
  await expect(page.locator("#group-today").getByText(habit, { exact: true })).toBeVisible();
});
