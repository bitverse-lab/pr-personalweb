import type { Page } from "@playwright/test";
import { expect, test } from "./support/owner";

// Drives the calendar against the live database. Every event is titled "E2E · …" and lives three
// months ahead, away from real plans; global-teardown sweeps anything a failed run leaves.
test.skip(!!process.env.CI, "touches the live database; run locally with pnpm test:e2e");
test.describe.configure({ mode: "serial", timeout: 120_000 });

const SLOW = { timeout: 30_000 };
const pad = (n: number) => String(n).padStart(2, "0");
const target = (() => {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + 3, 15);
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, year: d.getFullYear(), month: d.getMonth() };
})();
const tag = Date.now().toString(36);
const quickTitle = `E2E · Quick ${tag}`;
const timedTitle = `E2E · Timed ${tag}`;

// Holidays fill real days and would push test events into "+more"; their own test turns them on.
test.beforeEach(async ({ ownerPage }) => {
  await ownerPage.addInitScript(() => window.localStorage.setItem("cal:holidays", "0"));
});

const viewButton = (page: Page) => page.locator(".cal-view-btn");

async function openTargetMonth(page: Page) {
  await page.goto("/me/calendar");
  // FullCalendar loads after the page; navigation is disabled until it is ready.
  await expect(page.getByRole("button", { name: "Periode berikutnya" })).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press("m");
  await expect(viewButton(page)).toHaveText(/Bulan/);
  const title = new Date(target.year, target.month, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Periode berikutnya" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}

// Exact title match: "E2E · Quick x" must not also match its "(copy)".
const event = (page: Page, title: string) => page.locator(".fc-event").filter({ has: page.getByText(title, { exact: true }) });

test("quick add creates an event from a clicked day", async ({ ownerPage: page }) => {
  await openTargetMonth(page);
  await page.locator(`td.fc-daygrid-day[data-date="${target.date}"] .fc-daygrid-day-frame`).click();
  const pop = page.getByRole("dialog", { name: "Tambah acara" });
  await expect(pop).toBeVisible();
  await expect(pop.getByLabel("Judul acara")).toBeFocused();
  await pop.getByRole("radio", { name: "Fokus" }).click();
  await pop.getByLabel("Judul acara").fill(quickTitle);
  await pop.getByLabel("Judul acara").press("Enter");
  await expect(event(page, quickTitle)).toBeVisible(SLOW);
  // It lands with a one-shot highlight so the eye finds it.
  await expect(event(page, quickTitle)).toHaveClass(/is-landed/);
});

test("peek shows the event, duplicate copies it, delete offers undo", async ({ ownerPage: page }) => {
  await openTargetMonth(page);
  await event(page, quickTitle).click();
  const peek = page.getByRole("dialog", { name: quickTitle });
  await expect(peek.getByText("Fokus")).toBeVisible();
  await expect(peek.getByText("Seharian")).toBeVisible();

  await peek.getByRole("button", { name: "Duplikat" }).click();
  const dup = page.getByRole("dialog", { name: "Duplikat acara" });
  await expect(dup.getByLabel("Judul")).toHaveValue(`${quickTitle} (salinan)`);
  await dup.getByRole("button", { name: "Simpan" }).click();
  await expect(event(page, `${quickTitle} (salinan)`)).toBeVisible(SLOW);

  await event(page, `${quickTitle} (salinan)`).click();
  await page.getByRole("dialog", { name: `${quickTitle} (salinan)` }).getByRole("button", { name: "Hapus" }).click();
  await expect(event(page, `${quickTitle} (salinan)`)).toHaveCount(0, SLOW);
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(event(page, `${quickTitle} (salinan)`)).toBeVisible(SLOW);
});

test("category filter hides and restores events", async ({ ownerPage: page }) => {
  await openTargetMonth(page);
  await expect(event(page, quickTitle)).toBeVisible(SLOW);
  // "My calendars" in the sidebar: one checkbox per category.
  const box = page.getByRole("complementary", { name: "Sidebar kalender" }).getByRole("checkbox", { name: "Fokus" });
  await box.uncheck();
  await expect(event(page, quickTitle)).toHaveCount(0);
  await box.check();
  await expect(event(page, quickTitle)).toBeVisible();
});

test("overlapping times are flagged before saving", async ({ ownerPage: page }) => {
  await openTargetMonth(page);
  const at = (h: number) => `${target.date}T${pad(h)}:00`;

  await page.keyboard.press("n");
  let dialog = page.getByRole("dialog", { name: "Acara baru" });
  await dialog.getByLabel("Judul").fill(timedTitle);
  await dialog.getByLabel("Mulai").fill(at(9));
  await dialog.getByLabel("Berakhir").fill(at(10));
  await dialog.getByRole("button", { name: "Simpan" }).click();
  await expect(event(page, timedTitle)).toBeVisible(SLOW);

  await page.keyboard.press("n");
  dialog = page.getByRole("dialog", { name: "Acara baru" });
  await dialog.getByLabel("Mulai").fill(at(9));
  await dialog.getByLabel("Berakhir").fill(`${target.date}T09:30`);
  await expect(dialog.getByRole("status")).toContainText(timedTitle, SLOW);
  await dialog.getByRole("button", { name: "Batal" }).click();
});

test("keyboard shortcuts switch views and list themselves", async ({ ownerPage: page }) => {
  await page.goto("/me/calendar");
  await expect(page.getByRole("button", { name: "Periode berikutnya" })).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press("w");
  await expect(viewButton(page)).toHaveText(/Minggu/);
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Pintasan keyboard" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Pintasan keyboard" })).toHaveCount(0);
  await page.keyboard.press("y");
  await expect(viewButton(page)).toHaveText(/Tahun/);
  await expect(page.locator(".fc-multimonth")).toBeVisible();
  await page.keyboard.press("a");
  await expect(viewButton(page)).toHaveText(/Jadwal/);
  // The menu lists every view with its key.
  await viewButton(page).click();
  await expect(page.getByRole("menuitemradio", { name: /4 hari/ })).toBeVisible();
  await page.getByRole("menuitemradio", { name: /Bulan/ }).click();
  await expect(viewButton(page)).toHaveText(/Bulan/);
});

test("dragging an event to another day can be undone", async ({ ownerPage: page }) => {
  await openTargetMonth(page);
  const [y, m] = target.date.split("-");
  const from = `${y}-${m}-10`;
  const to = `${y}-${m}-11`;
  const title = `E2E · Move ${tag}`;
  await page.locator(`td.fc-daygrid-day[data-date="${from}"] .fc-daygrid-day-frame`).click();
  await page.getByLabel("Judul acara").fill(title);
  await page.getByLabel("Judul acara").press("Enter");
  await expect(event(page, title)).toBeVisible(SLOW);

  await event(page, title).dragTo(page.locator(`td.fc-daygrid-day[data-date="${to}"] .fc-daygrid-day-frame`));
  await expect(page.locator(`td.fc-daygrid-day[data-date="${to}"]`).getByText(title, { exact: true })).toBeVisible(SLOW);
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(page.locator(`td.fc-daygrid-day[data-date="${from}"]`).getByText(title, { exact: true })).toBeVisible(SLOW);
});

test("quick add edits the times and can save a task instead", async ({ ownerPage: page }) => {
  await openTargetMonth(page);
  const [y, m] = target.date.split("-");
  await page.locator(`td.fc-daygrid-day[data-date="${y}-${m}-20"] .fc-daygrid-day-frame`).click();
  const pop = page.getByRole("dialog", { name: "Tambah acara" });
  // A clicked day starts all-day; leaving all-day offers 9 to 10, and the end lists lengths.
  await pop.getByLabel("Seharian").uncheck();
  await expect(pop.getByLabel("Mulai")).toHaveValue(String(9 * 60));
  await pop.getByLabel("Berakhir").selectOption({ label: "11.00 (2 jam)" });
  await pop.getByLabel("Mulai").selectOption({ label: "13.00" });
  await expect(pop.getByLabel("Berakhir")).toHaveValue(String(15 * 60)); // the length is kept

  const title = `E2E · Task ${tag}`;
  await pop.getByRole("radio", { name: "Tugas" }).click();
  await pop.getByLabel("Judul acara").fill(title);
  await pop.getByLabel("Judul acara").press("Enter");
  await expect(page.locator(".fc-event.cal-task").filter({ hasText: title })).toBeVisible(SLOW);
});

test("the tasks panel adds a task and ticks it off", async ({ ownerPage: page }) => {
  await page.goto("/me/calendar");
  await page.getByRole("button", { name: "Tugas", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Tugas" });
  const title = `E2E · Panel ${tag}`;
  await panel.getByLabel("Tugas baru").fill(title);
  await panel.getByLabel("Tugas baru").press("Enter");
  await expect(panel.getByText(title, { exact: true })).toBeVisible(SLOW);
  await panel.getByRole("checkbox", { name: `Tandai "${title}" selesai` }).check();
  await expect(panel.getByRole("button", { name: /Selesai \(/ })).toBeVisible(SLOW);
});

test("search finds an event on another month and opens it", async ({ ownerPage: page }) => {
  await page.goto("/me/calendar");
  await expect(page.getByRole("button", { name: "Periode berikutnya" })).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press("/");
  await page.getByLabel("Cari acara").fill(timedTitle);
  await page.getByRole("button", { name: new RegExp(timedTitle) }).click();
  await expect(page.getByRole("dialog", { name: timedTitle })).toBeVisible(SLOW);
  await expect(event(page, timedTitle)).toBeVisible(SLOW);
});

test("Indonesian holidays show and can be hidden", async ({ ownerPage: page }) => {
  await page.goto("/me/calendar");
  await expect(page.getByRole("button", { name: "Periode berikutnya" })).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press("m");
  const holiday = page.locator(".fc-event.cal-holiday").first();
  // December always has Christmas.
  while (!(await page.getByRole("heading", { name: /Desember/ }).count())) await page.getByRole("button", { name: "Periode berikutnya" }).click();
  const box = page.getByRole("checkbox", { name: "Hari libur di Indonesia" });
  await box.check();
  await expect(holiday).toBeVisible(SLOW);
  await box.uncheck();
  await expect(page.locator(".fc-event.cal-holiday")).toHaveCount(0);
});

test("a weekly event repeats, and one occurrence can be deleted and restored", async ({ ownerPage: page }) => {
  await openTargetMonth(page);
  const title = `E2E · Weekly ${tag}`;
  const [y, m] = target.date.split("-");
  await page.keyboard.press("n");
  const dialog = page.getByRole("dialog", { name: "Acara baru" });
  await dialog.getByLabel("Judul").fill(title);
  await dialog.getByLabel("Mulai").fill(`${y}-${m}-02T07:00`);
  await dialog.getByLabel("Berakhir").fill(`${y}-${m}-02T08:00`);
  await dialog.getByLabel("Ulangi", { exact: true }).selectOption("weekly");
  await dialog.getByLabel("Notifikasi").selectOption("10");
  await dialog.getByRole("button", { name: "Simpan" }).click();

  const all = event(page, title);
  await expect(all.first()).toBeVisible(SLOW);
  const count = await all.count();
  expect(count).toBeGreaterThanOrEqual(4);

  await all.nth(1).click();
  const peek = page.getByRole("dialog", { name: title });
  await expect(peek.getByText(/Mingguan pada /)).toBeVisible();
  await expect(peek.getByText("10 menit sebelumnya")).toBeVisible();
  await peek.getByRole("button", { name: "Hapus" }).click();
  await peek.getByRole("button", { name: "Acara ini" }).click();
  await expect(all).toHaveCount(count - 1, SLOW);
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(all).toHaveCount(count, SLOW);

  await all.first().click();
  await page.getByRole("dialog", { name: title }).getByRole("button", { name: "Hapus" }).click();
  await page.getByRole("dialog", { name: title }).getByRole("button", { name: "Semua acara" }).click();
  await expect(all).toHaveCount(0, SLOW);
});

test("a reminder shows when its moment comes", async ({ ownerPage: page }) => {
  const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const start = new Date(Date.now() + 6 * 60_000);
  const title = `E2E · Remind ${tag}`;
  await page.goto("/me/calendar");
  await expect(page.getByRole("button", { name: "Periode berikutnya" })).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press("n");
  const dialog = page.getByRole("dialog", { name: "Acara baru" });
  await dialog.getByLabel("Judul").fill(title);
  await dialog.getByLabel("Mulai").fill(local(start));
  await dialog.getByLabel("Berakhir").fill(local(new Date(start.getTime() + 30 * 60_000)));
  await dialog.getByLabel("Notifikasi").selectOption("5");
  await dialog.getByRole("button", { name: "Simpan" }).click();
  // Without notification permission (headless), it arrives as a toast within a minute or so.
  await expect(page.getByText(new RegExp(`${title} · Mulai dalam`))).toBeVisible({ timeout: 90_000 });
});
