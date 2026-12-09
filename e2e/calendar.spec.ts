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
  await expect(page.getByRole("button", { name: "Next period" })).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press("m");
  await expect(viewButton(page)).toHaveText(/Month/);
  const title = new Date(target.year, target.month, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Next period" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}

// Exact title match: "E2E · Quick x" must not also match its "(copy)".
const event = (page: Page, title: string) => page.locator(".fc-event").filter({ has: page.getByText(title, { exact: true }) });

test("quick add creates an event from a clicked day", async ({ ownerPage: page }) => {
  await openTargetMonth(page);
  await page.locator(`td.fc-daygrid-day[data-date="${target.date}"] .fc-daygrid-day-frame`).click();
  const pop = page.getByRole("dialog", { name: "Add event" });
  await expect(pop).toBeVisible();
  await expect(pop.getByLabel("Event title")).toBeFocused();
  await pop.getByRole("radio", { name: "Focus" }).click();
  await pop.getByLabel("Event title").fill(quickTitle);
  await pop.getByLabel("Event title").press("Enter");
  await expect(event(page, quickTitle)).toBeVisible(SLOW);
  // It lands with a one-shot highlight so the eye finds it.
  await expect(event(page, quickTitle)).toHaveClass(/is-landed/);
});

test("peek shows the event, duplicate copies it, delete offers undo", async ({ ownerPage: page }) => {
  await openTargetMonth(page);
  await event(page, quickTitle).click();
  const peek = page.getByRole("dialog", { name: quickTitle });
  await expect(peek.getByText("Focus")).toBeVisible();
  await expect(peek.getByText("All day")).toBeVisible();

  await peek.getByRole("button", { name: "Duplicate" }).click();
  const dup = page.getByRole("dialog", { name: "Duplicate event" });
  await expect(dup.getByLabel("Title")).toHaveValue(`${quickTitle} (copy)`);
  await dup.getByRole("button", { name: "Save" }).click();
  await expect(event(page, `${quickTitle} (copy)`)).toBeVisible(SLOW);

  await event(page, `${quickTitle} (copy)`).click();
  await page.getByRole("dialog", { name: `${quickTitle} (copy)` }).getByRole("button", { name: "Delete" }).click();
  await expect(event(page, `${quickTitle} (copy)`)).toHaveCount(0, SLOW);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(event(page, `${quickTitle} (copy)`)).toBeVisible(SLOW);
});

test("category filter hides and restores events", async ({ ownerPage: page }) => {
  await openTargetMonth(page);
  await expect(event(page, quickTitle)).toBeVisible(SLOW);
  // "My calendars" in the sidebar: one checkbox per category.
  const box = page.getByRole("complementary", { name: "Calendar sidebar" }).getByRole("checkbox", { name: "Focus" });
  await box.uncheck();
  await expect(event(page, quickTitle)).toHaveCount(0);
  await box.check();
  await expect(event(page, quickTitle)).toBeVisible();
});

test("overlapping times are flagged before saving", async ({ ownerPage: page }) => {
  await openTargetMonth(page);
  const at = (h: number) => `${target.date}T${pad(h)}:00`;

  await page.keyboard.press("n");
  let dialog = page.getByRole("dialog", { name: "New event" });
  await dialog.getByLabel("Title").fill(timedTitle);
  await dialog.getByLabel("Starts").fill(at(9));
  await dialog.getByLabel("Ends").fill(at(10));
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(event(page, timedTitle)).toBeVisible(SLOW);

  await page.keyboard.press("n");
  dialog = page.getByRole("dialog", { name: "New event" });
  await dialog.getByLabel("Starts").fill(at(9));
  await dialog.getByLabel("Ends").fill(`${target.date}T09:30`);
  await expect(dialog.getByRole("status")).toContainText(timedTitle, SLOW);
  await dialog.getByRole("button", { name: "Cancel" }).click();
});

test("keyboard shortcuts switch views and list themselves", async ({ ownerPage: page }) => {
  await page.goto("/me/calendar");
  await expect(page.getByRole("button", { name: "Next period" })).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press("w");
  await expect(viewButton(page)).toHaveText(/Week/);
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toHaveCount(0);
  await page.keyboard.press("y");
  await expect(viewButton(page)).toHaveText(/Year/);
  await expect(page.locator(".fc-multimonth")).toBeVisible();
  await page.keyboard.press("a");
  await expect(viewButton(page)).toHaveText(/Schedule/);
  // The menu lists every view with its key.
  await viewButton(page).click();
  await expect(page.getByRole("menuitemradio", { name: /4 days/ })).toBeVisible();
  await page.getByRole("menuitemradio", { name: /Month/ }).click();
  await expect(viewButton(page)).toHaveText(/Month/);
});

test("dragging an event to another day can be undone", async ({ ownerPage: page }) => {
  await openTargetMonth(page);
  const [y, m] = target.date.split("-");
  const from = `${y}-${m}-10`;
  const to = `${y}-${m}-11`;
  const title = `E2E · Move ${tag}`;
  await page.locator(`td.fc-daygrid-day[data-date="${from}"] .fc-daygrid-day-frame`).click();
  await page.getByLabel("Event title").fill(title);
  await page.getByLabel("Event title").press("Enter");
  await expect(event(page, title)).toBeVisible(SLOW);

  await event(page, title).dragTo(page.locator(`td.fc-daygrid-day[data-date="${to}"] .fc-daygrid-day-frame`));
  await expect(page.locator(`td.fc-daygrid-day[data-date="${to}"]`).getByText(title, { exact: true })).toBeVisible(SLOW);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(`td.fc-daygrid-day[data-date="${from}"]`).getByText(title, { exact: true })).toBeVisible(SLOW);
});

test("quick add edits the times and can save a task instead", async ({ ownerPage: page }) => {
  await openTargetMonth(page);
  const [y, m] = target.date.split("-");
  await page.locator(`td.fc-daygrid-day[data-date="${y}-${m}-20"] .fc-daygrid-day-frame`).click();
  const pop = page.getByRole("dialog", { name: "Add event" });
  // A clicked day starts all-day; leaving all-day offers 9 to 10, and the end lists lengths.
  await pop.getByLabel("All day").uncheck();
  await expect(pop.getByLabel("Starts")).toHaveValue(String(9 * 60));
  await pop.getByLabel("Ends").selectOption({ label: "11:00 AM (2 hr)" });
  await pop.getByLabel("Starts").selectOption({ label: "1:00 PM" });
  await expect(pop.getByLabel("Ends")).toHaveValue(String(15 * 60)); // the length is kept

  const title = `E2E · Task ${tag}`;
  await pop.getByRole("radio", { name: "Task" }).click();
  await pop.getByLabel("Event title").fill(title);
  await pop.getByLabel("Event title").press("Enter");
  await expect(page.locator(".fc-event.cal-task").filter({ hasText: title })).toBeVisible(SLOW);
});

test("the tasks panel adds a task and ticks it off", async ({ ownerPage: page }) => {
  await page.goto("/me/calendar");
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Tasks" });
  const title = `E2E · Panel ${tag}`;
  await panel.getByLabel("New task").fill(title);
  await panel.getByLabel("New task").press("Enter");
  await expect(panel.getByText(title, { exact: true })).toBeVisible(SLOW);
  await panel.getByRole("checkbox", { name: `Mark "${title}" done` }).check();
  await expect(panel.getByRole("button", { name: /Completed \(/ })).toBeVisible(SLOW);
});

test("search finds an event on another month and opens it", async ({ ownerPage: page }) => {
  await page.goto("/me/calendar");
  await expect(page.getByRole("button", { name: "Next period" })).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press("/");
  await page.getByLabel("Search events").fill(timedTitle);
  await page.getByRole("button", { name: new RegExp(timedTitle) }).click();
  await expect(page.getByRole("dialog", { name: timedTitle })).toBeVisible(SLOW);
  await expect(event(page, timedTitle)).toBeVisible(SLOW);
});

test("Indonesian holidays show and can be hidden", async ({ ownerPage: page }) => {
  await page.goto("/me/calendar");
  await expect(page.getByRole("button", { name: "Next period" })).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press("m");
  const holiday = page.locator(".fc-event.cal-holiday").first();
  // December always has Christmas.
  while (!(await page.getByRole("heading", { name: /December/ }).count())) await page.getByRole("button", { name: "Next period" }).click();
  const box = page.getByRole("checkbox", { name: "Holidays in Indonesia" });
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
  const dialog = page.getByRole("dialog", { name: "New event" });
  await dialog.getByLabel("Title").fill(title);
  await dialog.getByLabel("Starts").fill(`${y}-${m}-02T07:00`);
  await dialog.getByLabel("Ends").fill(`${y}-${m}-02T08:00`);
  await dialog.getByLabel("Repeat", { exact: true }).selectOption("weekly");
  await dialog.getByLabel("Notification").selectOption("10");
  await dialog.getByRole("button", { name: "Save" }).click();

  const all = event(page, title);
  await expect(all.first()).toBeVisible(SLOW);
  const count = await all.count();
  expect(count).toBeGreaterThanOrEqual(4);

  await all.nth(1).click();
  const peek = page.getByRole("dialog", { name: title });
  await expect(peek.getByText(/Weekly on /)).toBeVisible();
  await expect(peek.getByText("10 minutes before")).toBeVisible();
  await peek.getByRole("button", { name: "Delete" }).click();
  await peek.getByRole("button", { name: "This event" }).click();
  await expect(all).toHaveCount(count - 1, SLOW);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(all).toHaveCount(count, SLOW);

  await all.first().click();
  await page.getByRole("dialog", { name: title }).getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: title }).getByRole("button", { name: "All events" }).click();
  await expect(all).toHaveCount(0, SLOW);
});

test("a reminder shows when its moment comes", async ({ ownerPage: page }) => {
  const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const start = new Date(Date.now() + 6 * 60_000);
  const title = `E2E · Remind ${tag}`;
  await page.goto("/me/calendar");
  await expect(page.getByRole("button", { name: "Next period" })).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press("n");
  const dialog = page.getByRole("dialog", { name: "New event" });
  await dialog.getByLabel("Title").fill(title);
  await dialog.getByLabel("Starts").fill(local(start));
  await dialog.getByLabel("Ends").fill(local(new Date(start.getTime() + 30 * 60_000)));
  await dialog.getByLabel("Notification").selectOption("5");
  await dialog.getByRole("button", { name: "Save" }).click();
  // Without notification permission (headless), it arrives as a toast within a minute or so.
  await expect(page.getByText(new RegExp(`${title} · Starts in`))).toBeVisible({ timeout: 90_000 });
});
