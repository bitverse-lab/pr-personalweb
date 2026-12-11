import { expect, test } from "./support/owner";

// Drives Career against the live database. The company and role are both "E2E · …";
// global-teardown deletes them (applications cascade with the company).
test.skip(!!process.env.CI, "touches the live database; run locally with pnpm test:e2e");
test.describe.configure({ mode: "serial", timeout: 120_000 });

const SLOW = { timeout: 30_000 };
const tag = Date.now().toString(36);
const company = `E2E · Co ${tag}`;
const role = `E2E · Engineer ${tag}`;

test.use({ viewport: { width: 1440, height: 1400 } });

test("a new application lands in Wishlist", async ({ ownerPage: page }) => {
  await page.goto("/me/career");
  await page.getByRole("button", { name: /Lamaran baru/ }).click();
  const dialog = page.getByRole("dialog", { name: "Lamaran baru" });
  await dialog.getByLabel("Perusahaan").fill(company);
  await dialog.getByLabel("Posisi").fill(role);
  await dialog.getByRole("button", { name: /Simpan|Tambah|Buat/ }).click();
  // Saving opens the new application.
  await page.waitForURL(/\/me\/career\/applications\/[0-9a-f-]{36}$/, SLOW);
  await expect(page.locator(".stepper-step.is-current")).toContainText("Incaran");

  await page.goto("/me/career");
  await expect(page.locator(".pl-col").first().getByText(role, { exact: true })).toBeVisible(SLOW);
  await expect(page.locator(".pl-card", { hasText: role }).getByText("Baru hari ini")).toBeVisible();
});

test("detail: move to the next stage with one click, then undo", async ({ ownerPage: page }) => {
  await page.goto("/me/career");
  await page.getByRole("button", { name: role, exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Detail lamaran" });
  await panel.getByRole("link", { name: "Buka" }).click();
  await expect(page.locator(".stepper")).toBeVisible(SLOW);
  await expect(page.locator(".stepper-step.is-current")).toContainText("Incaran");

  await page.getByRole("button", { name: "Pindah ke Dilamar" }).click();
  await expect(page.locator(".stepper-step.is-current")).toContainText("Dilamar", SLOW);
  await expect(page.getByRole("button", { name: "Pindah ke Seleksi" })).toBeVisible();

  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(page.locator(".stepper-step.is-current")).toContainText("Incaran", SLOW);
});

test("board: drag to Applied, then undo", async ({ ownerPage: page }) => {
  await page.goto("/me/career");
  const card = page.locator(".pl-card", { hasText: role });
  await expect(card).toBeVisible(SLOW);
  const from = (await card.boundingBox())!;
  const to = (await page.locator(".pl-col").nth(1).boundingBox())!;

  await page.mouse.move(from.x + 30, from.y + 60);
  await page.mouse.down();
  await page.mouse.move(from.x + 50, from.y + 70, { steps: 4 });
  // Guard: only drop if the lifted card is ours; otherwise cancel, so real data is never moved.
  const lifted = page.locator(".pl-card.is-lifted");
  if (!(await lifted.textContent())?.includes(role)) {
    await page.keyboard.press("Escape");
    await page.mouse.up();
    throw new Error("Grabbed the wrong card; drag cancelled.");
  }
  await page.mouse.move(to.x + to.width / 2, to.y + 120, { steps: 12 });
  await page.mouse.up();

  await expect(page.locator(".pl-col").nth(1).getByText(role, { exact: true })).toBeVisible(SLOW);
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(page.locator(".pl-col").first().getByText(role, { exact: true })).toBeVisible(SLOW);
  // The board updates before the server does; reload to prove the undo was actually saved.
  await expect(async () => {
    await page.reload();
    await expect(page.locator(".pl-col").first().getByText(role, { exact: true })).toBeVisible({ timeout: 5_000 });
  }).toPass(SLOW);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("board: a swipe over a card scrolls; a long press drags it", async ({ ownerPage: page }) => {
    await page.goto("/me/career");
    const card = page.locator(".pl-card", { hasText: role });
    await expect(card).toBeVisible(SLOW);
    // Put the card near the top so the next column is on screen below it.
    await card.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 120));
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    const at = async () => {
      const b = (await card.boundingBox())!;
      return { x: b.x + 40, y: b.y + 20 };
    };

    // A quick swipe down is a scroll back up the page, not a drag.
    let { x, y } = await at();
    const before = await page.evaluate(() => window.scrollY);
    await touch("touchStart", x, y);
    for (let i = 1; i <= 8; i++) await touch("touchMove", x, y + i * 12);
    await touch("touchEnd");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(before);
    await expect(page.locator(".pl-card.is-lifted")).toHaveCount(0);

    // Press and hold, then move: the card lifts and drops into the next stage.
    await card.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 120));
    ({ x, y } = await at());
    await touch("touchStart", x, y);
    await page.waitForTimeout(400);
    await touch("touchMove", x + 4, y + 4);
    const lifted = page.locator(".pl-card.is-lifted");
    if (!(await lifted.textContent())?.includes(role)) {
      await touch("touchEnd");
      throw new Error("Grabbed the wrong card; drag ended.");
    }
    const to = (await page.locator(".pl-col").nth(1).boundingBox())!;
    for (let i = 1; i <= 10; i++) await touch("touchMove", x + ((to.x + to.width / 2 - x) * i) / 10, y + ((to.y + 40 - y) * i) / 10);
    await touch("touchEnd");

    await expect(page.locator(".pl-col").nth(1).getByText(role, { exact: true })).toBeVisible(SLOW);
    await page.getByRole("button", { name: "Urungkan" }).click();
    await expect(page.locator(".pl-col").first().getByText(role, { exact: true })).toBeVisible(SLOW);
  });
});

test("details panel: change the stage from the dropdown, then undo", async ({ ownerPage: page }) => {
  await page.goto("/me/career");
  await page.getByRole("button", { name: role, exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Detail lamaran" });
  await expect(panel.getByRole("heading", { name: role })).toBeVisible();
  await panel.getByLabel("Tahap").selectOption("screening");
  await expect(page.locator(".pl-col").nth(2).getByText(role, { exact: true })).toBeVisible(SLOW);
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(page.locator(".pl-col").first().getByText(role, { exact: true })).toBeVisible(SLOW);
  await expect(panel.getByLabel("Tahap")).toHaveValue("wishlist");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
});

test("details panel: rate excitement and set a follow-up date", async ({ ownerPage: page }) => {
  await page.goto("/me/career");
  await page.getByRole("button", { name: role, exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Detail lamaran" });
  await panel.getByRole("radio", { name: "4 bintang" }).click();
  await expect(page.getByText("Dinilai 4 dari 5")).toBeVisible(SLOW);
  const card = page.locator(".pl-card", { hasText: role });
  await expect(card.getByRole("img", { name: "Antusiasme: 4 dari 5" })).toBeVisible(SLOW);
  await expect(panel.getByRole("radio", { name: "4 bintang" })).toHaveAttribute("aria-checked", "true");

  await panel.getByLabel("Follow-up pada").fill("2099-01-01");
  await expect(card.getByText("Follow-up 1 Jan")).toBeVisible(SLOW);
  // A follow-up date that has arrived turns into the nudge.
  await panel.getByLabel("Follow-up pada").fill("2020-01-01");
  await expect(card.locator(".pl-pill--nudge")).toBeVisible(SLOW);
  await panel.getByLabel("Follow-up pada").fill("");
  await expect(card.locator(".pl-pill")).toHaveCount(0, SLOW);
});

test("board: + on a column adds straight into that stage", async ({ ownerPage: page }) => {
  const second = `E2E · Designer ${tag}`;
  await page.goto("/me/career");
  await page.getByRole("button", { name: "Tambah lamaran ke Dilamar" }).click();
  const dialog = page.getByRole("dialog", { name: "Lamaran baru" });
  await expect(dialog.getByLabel("Tahap")).toHaveValue("applied");
  await dialog.getByLabel("Perusahaan").fill(company);
  await dialog.getByLabel("Posisi").fill(second);
  await dialog.getByRole("button", { name: /Simpan|Tambah|Buat/ }).click();
  // Stays on the board; the card lands in Applied.
  await expect(page.locator(".pl-col").nth(1).getByText(second, { exact: true })).toBeVisible(SLOW);
  await expect(page).toHaveURL(/\/me\/career$/);
});

test("table view filters by stage chip and sorts by role", async ({ ownerPage: page }) => {
  // The old list URL still works and lands on the table.
  await page.goto("/me/career/applications");
  await expect(page).toHaveURL(/view=table/, SLOW);
  await page.getByRole("link", { name: /^Incaran/ }).click();
  await expect(page).toHaveURL(/status=wishlist/, SLOW);
  await expect(page.getByRole("button", { name: role, exact: true })).toBeVisible(SLOW);
  await page.getByRole("link", { name: /^Tawaran/ }).click();
  await expect(page.getByText(role, { exact: true })).toHaveCount(0);

  await page.goto(`/me/career?view=table&q=${encodeURIComponent(tag)}`);
  await page.getByRole("button", { name: "Posisi", exact: true }).click();
  await expect(page.getByRole("columnheader", { name: "Posisi" })).toHaveAttribute("aria-sort", "ascending");
  await expect(page.locator(".career-table-role")).toHaveText([`E2E · Designer ${tag}`, role]);
});
