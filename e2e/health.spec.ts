import { expect, test } from "./support/owner";

// Checks the Health pages against the live database. The quick-log and forgotten-workout tests write,
// and delete their own rows.
test.skip(!!process.env.CI, "reads the live database; run locally with pnpm test:e2e");
test.describe.configure({ timeout: 120_000 });

const SLOW = { timeout: 30_000 };

test("overview shows today's rings and the trends", async ({ ownerPage: page }) => {
  await page.goto("/me/health");
  await expect(page.getByRole("heading", { name: "Hari ini" })).toBeVisible(SLOW);
  await expect(page.getByRole("img", { name: /^Kalori: / })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Latihan: / })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tren" })).toBeVisible();
});

test("quick log adds water and a weigh-in from the overview", async ({ ownerPage: page }) => {
  const { openSql, findOwner } = await import("./support/owner-db");
  const sql = openSql();
  const owner = await findOwner(sql);
  const [{ now: started }] = await sql`select now()`;
  // Logging weight overwrites that day's entry; only try it when the owner has none around today.
  const [{ n: nearby }] = await sql`
    select count(*)::int as n from weight_entry
    where user_id = ${owner.id} and date between current_date - 1 and current_date + 1`;
  try {
    await page.goto("/me/health");
    await page.getByRole("button", { name: "+250 ml" }).click();
    await expect(page.getByText("+250 ml air")).toBeVisible(SLOW);
    if (nearby === 0) {
      await page.getByLabel("Berat badan").fill("71.3");
      await page.getByRole("button", { name: "Catat", exact: true }).click();
      await expect(page.getByText("71.3 kg dicatat")).toBeVisible(SLOW);
      await expect(page.locator(".health-trend-line")).toContainText("71.3 kg", SLOW);
    }
  } finally {
    await sql`delete from water_entry where user_id = ${owner.id} and created_at >= ${started}`;
    if (nearby === 0) await sql`delete from weight_entry where user_id = ${owner.id} and created_at >= ${started}`;
    await sql.end();
  }
});

test("weight page leads with the trend and keeps the log form short", async ({ ownerPage: page }) => {
  await page.goto("/me/health/weight");
  await expect(page.getByText("Berat tren")).toBeVisible(SLOW);
  await expect(page.getByLabel(/Lemak tubuh/)).toHaveCount(0);
  await page.getByRole("button", { name: "+ Lemak tubuh, catatan" }).click();
  await expect(page.getByLabel(/Lemak tubuh/)).toBeVisible();
});

test("weight entries start with the last two weeks and unfold", async ({ ownerPage: page }) => {
  await page.goto("/me/health/weight");
  await expect(page.getByText("Berat tren")).toBeVisible(SLOW);
  if (await page.getByText("Belum ada catatan berat").isVisible()) test.skip(true, "no weight entries to list");
  const rows = page.locator("table").last().locator("tbody tr");
  await expect(rows.first()).toBeVisible(SLOW);
  const more = page.getByRole("button", { name: /Tampilkan semua \d+ catatan/ });
  if ((await more.count()) === 0) test.skip(true, "fewer than 15 entries: nothing to fold");
  await expect(rows).toHaveCount(14);
  await more.click();
  expect(await rows.count()).toBeGreaterThan(14);
  await expect(page.getByRole("button", { name: "Tampilkan lebih sedikit" })).toBeVisible();
});

test("workout history is grouped by week with totals, and no impossible durations", async ({ ownerPage: page }) => {
  await page.goto("/me/health/workouts");
  const weeks = page.locator(".wk-week");
  await expect(weeks.first()).toBeVisible(SLOW);
  await expect(weeks.first().locator(".wk-week-totals")).toContainText(/latihan ·/);
  // A forgotten session must never show as days of training.
  const stats = await page.locator(".wk-row-stats").allTextContents();
  for (const text of stats) {
    const m = /(\d+) h/.exec(text);
    if (m) expect(Number(m[1])).toBeLessThanOrEqual(6);
  }
});

test("a workout left open for hours is closed at the length you give it", async ({ ownerPage: page }) => {
  const { openSql, findOwner } = await import("./support/owner-db");
  const sql = openSql();
  const owner = await findOwner(sql);
  const [exercise] = await sql`select id from exercise where user_id = ${owner.id} limit 1`;
  const [w] = await sql`
    insert into workout (user_id, date, name, started_at, status)
    values (${owner.id}, (now() - interval '10 hours')::date, ${`E2E · Forgotten ${Date.now().toString(36)}`}, now() - interval '10 hours', 'in_progress')
    returning id`;
  await sql`insert into workout_set (user_id, workout_id, exercise_id, exercise_order, set_number, reps, done) values (${owner.id}, ${w.id}, ${exercise.id}, 0, 1, 10, true)`;
  try {
    await page.goto(`/me/health/workouts/${w.id}`);
    await expect(page.getByText(/mungkin lupa diselesaikan/)).toBeVisible(SLOW);
    await page.getByLabel("Menit").fill("45");
    await page.getByRole("button", { name: "Selesaikan dengan durasi ini" }).click();
    await page.waitForURL(/\/me\/health\/workouts$/, SLOW);
    const [row] = await sql`select status, extract(epoch from ended_at - started_at)::int as secs from workout where id = ${w.id}`;
    expect(row.status).toBe("completed");
    expect(row.secs).toBe(45 * 60);
  } finally {
    await sql`delete from workout where id = ${w.id}`;
    await sql.end();
  }
});
