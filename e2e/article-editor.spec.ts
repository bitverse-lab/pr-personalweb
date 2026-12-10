import type { Page } from "@playwright/test";
import { expect, test } from "./support/owner";

// The article editor's saving rules. Writes "E2E · " drafts and deletes them; global-teardown
// sweeps anything a crashed test left behind.
test.skip(!!process.env.CI, "touches the live database; run locally with pnpm test:e2e");
test.describe.configure({ timeout: 120_000 });

const SLOW = { timeout: 30_000 };
const tag = () => Date.now().toString(36);

async function newDraft(page: Page, title: string) {
  await page.goto("/me/articles");
  await page.getByRole("button", { name: /artikel baru/i }).click();
  await page.waitForURL(/\/me\/articles\/[0-9a-f-]{36}$/);
  await page.getByLabel("Judul artikel").fill(title);
  return page.url();
}

const saved = (page: Page) => expect(page.getByRole("status").filter({ hasText: /(^|\s)Tersimpan\b/})).toBeVisible(SLOW);

async function remove(page: Page, url: string) {
  await page.goto(url);
  await page.getByRole("button", { name: /^Hapus$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Hapus" }).click();
  await page.waitForURL(/\/me\/articles$/, SLOW);
}

test("going to Preview and back keeps the writing, and later edits build on it", async ({ ownerPage: page }) => {
  const url = await newDraft(page, `E2E · Preview ${tag()}`);
  try {
    const editor = page.getByRole("textbox", { name: "Editor" });
    await editor.fill("First paragraph written before previewing.");
    await page.getByRole("button", { name: "Pratinjau" }).click();
    await expect(page.getByRole("article", { name: "Pratinjau" })).toContainText("First paragraph written before previewing.");
    await page.getByRole("button", { name: "Tulis" }).click();
    await expect(editor).toContainText("First paragraph written before previewing.");
    await editor.press("End");
    await editor.pressSequentially(" More after.");
    await saved(page);
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Editor" })).toContainText("First paragraph written before previewing. More after.", SLOW);
  } finally {
    await remove(page, url);
  }
});

test("a project's case study survives Preview and back", async ({ ownerPage: page }) => {
  await page.goto("/me/projects");
  await page.getByRole("button", { name: /proyek baru/i }).click();
  await page.waitForURL(/\/me\/projects\/[0-9a-f-]{36}$/);
  const url = page.url();
  try {
    await page.getByLabel("Judul proyek").fill(`E2E · Project preview ${tag()}`);
    const editor = page.getByRole("textbox", { name: "Editor" });
    await editor.fill("Case study written before previewing.");
    await page.getByRole("button", { name: "Pratinjau" }).click();
    await page.getByRole("button", { name: "Tulis" }).click();
    await expect(editor).toContainText("Case study written before previewing.");
    await editor.press("End");
    await editor.pressSequentially(" Still here.");
    await saved(page);
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Editor" })).toContainText("Case study written before previewing. Still here.", SLOW);
  } finally {
    await page.goto(url);
    await page.getByRole("button", { name: /^Hapus$/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Hapus" }).click();
    await page.waitForURL(/\/me\/projects$/, SLOW);
  }
});

test("a title that clashes with another article's slug still saves, numbered", async ({ ownerPage: page }) => {
  const title = `E2E · Clash ${tag()}`;
  const first = await newDraft(page, title);
  await saved(page);
  const base = await page.locator("#article-slug").inputValue();
  const second = await newDraft(page, title);
  try {
    await page.getByRole("textbox", { name: "Editor" }).fill("Body of the second article.");
    await saved(page);
    await expect(page.locator("#article-slug")).toHaveValue(`${base}-2`);
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Editor" })).toContainText("Body of the second article.", SLOW);
  } finally {
    await remove(page, second);
    await remove(page, first);
  }
});

test("a half-typed cover URL does not stop the article from saving", async ({ ownerPage: page }) => {
  const url = await newDraft(page, `E2E · Cover ${tag()}`);
  try {
    await page.locator("#article-cover").fill("htt");
    await expect(page.getByText(/Pakai link lengkap yang diawali https/)).toBeVisible();
    await page.getByRole("textbox", { name: "Editor" }).fill("Saved despite the cover field.");
    await saved(page);
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Editor" })).toContainText("Saved despite the cover field.", SLOW);
  } finally {
    await remove(page, url);
  }
});

test("Publish waits for a title and writing; Ctrl+S saves at once", async ({ ownerPage: page }) => {
  const url = await newDraft(page, "");
  try {
    const publish = page.getByRole("button", { name: /^Terbitkan$/ });
    await expect(publish).toBeDisabled();
    await page.getByLabel("Judul artikel").fill(`E2E · Ready ${tag()}`);
    const editor = page.getByRole("textbox", { name: "Editor" });
    await editor.fill("Enough to publish.");
    await expect(publish).toBeEnabled();
    await editor.press("ControlOrMeta+s");
    await saved(page);
  } finally {
    await remove(page, url);
  }
});

test("an image pasted into the editor is uploaded and stays in the article", async ({ ownerPage: page }) => {
  const url = await newDraft(page, `E2E · Paste image ${tag()}`);
  const fileName = `e2e-paste-${tag()}.png`;
  try {
    const editor = page.getByRole("textbox", { name: "Editor" });
    await editor.fill("Screenshot below.");
    await editor.press("End");
    // A small generated PNG, pasted the way a screenshot arrives from the clipboard.
    await editor.evaluate(async (el, name) => {
      const canvas = document.createElement("canvas");
      canvas.width = 120;
      canvas.height = 80;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#2a52c3";
      ctx.fillRect(0, 0, 120, 80);
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), "image/png"));
      const dt = new DataTransfer();
      dt.items.add(new File([blob], name, { type: "image/png" }));
      el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    }, fileName);
    const img = editor.locator('img[src*="/storage/v1/object/public/"]');
    await expect(img).toHaveCount(1, SLOW);
    await saved(page);
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Editor" }).locator('img[src*="/storage/v1/object/public/"]')).toHaveCount(1, SLOW);
  } finally {
    await remove(page, url);
    // Leave no test image behind in Storage.
    await page.goto("/me/media");
    const del = page.getByRole("button", { name: `Hapus ${fileName}` });
    if (await del.count()) {
      await del.click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Hapus" }).click();
      await expect(page.getByRole("button", { name: `Hapus ${fileName}` })).toHaveCount(0, SLOW);
    }
  }
});
