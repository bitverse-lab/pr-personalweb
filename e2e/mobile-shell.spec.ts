import { expect, test } from "./support/owner";

// The workspace on a phone: app bar + bottom navigation instead of the sidebar. Read-only.
test.skip(!!process.env.CI, "needs the owner session; run locally with pnpm test:e2e");
test.use({ viewport: { width: 390, height: 844 } });

const SLOW = { timeout: 30_000 };

test("bottom bar navigates, and More opens every section as a sheet", async ({ ownerPage: page }) => {
  await page.goto("/me");
  const bar = page.locator(".me-bottom-nav");
  await expect(bar).toBeVisible(SLOW);
  await expect(page.locator(".me-sidebar")).toBeHidden();
  await expect(bar.getByRole("link", { name: "Ringkasan" })).toHaveAttribute("aria-current", "page");

  await bar.getByRole("link", { name: "Tugas" }).click();
  await expect(page).toHaveURL(/\/me\/tasks/, SLOW);
  await expect(page.locator(".me-topbar-title")).toHaveText("Tugas");
  await expect(page.locator(".me-topbar-title")).toHaveClass(/is-hidden/); // the page h1 is still in view
  await expect(bar.getByRole("link", { name: "Tugas" })).toHaveAttribute("aria-current", "page");

  await bar.getByRole("button", { name: /^Lainnya/ }).click();
  const sheet = page.getByRole("dialog", { name: "Menu navigasi" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("link", { name: "Jurnal" }).click();
  await expect(page).toHaveURL(/\/me\/journal/, SLOW);
  await expect(sheet).toBeHidden();
  await expect(page.locator(".me-topbar-title")).toHaveText("Jurnal");
  await expect(bar.getByRole("button", { name: /^Lainnya/ })).toHaveAttribute("aria-current", "page");
});

test("content is not hidden behind the bottom bar", async ({ ownerPage: page }) => {
  await page.goto("/me/tasks");
  await expect(page.locator(".me-bottom-nav")).toBeVisible(SLOW);
  const pad = await page.locator("#me-main").evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
  const bar = await page.locator(".me-bottom-nav").evaluate((el) => el.getBoundingClientRect().height);
  expect(pad).toBeGreaterThanOrEqual(bar);

  // Scrolling the page h1 away brings the small title into the app bar.
  await page.goto("/me");
  await expect(page.locator(".me-topbar-title")).toHaveClass(/is-hidden/, SLOW);
  await page.mouse.wheel(0, 600);
  await expect(page.locator(".me-topbar-title")).not.toHaveClass(/is-hidden/);
});
