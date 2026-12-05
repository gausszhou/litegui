import { expect, test } from "@playwright/test";

declare global {
  interface Window {
    designcraft?: { run: (input: unknown) => Promise<unknown> };
  }
}

const DESIGNCRAFT_URL = process.env.LITEGUI_DESIGNCRAFT_URL ?? "http://127.0.0.1:5191/";

const composeStats = (page: import("@playwright/test").Page) => page.locator("#dc-compose-stats");

test("designcraft mounts the page-layout workspace", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(DESIGNCRAFT_URL);

  await expect(page.locator(".dc-topbar")).toBeVisible();
  await expect(page.locator(".dc-menubar-item")).toHaveCount(8);
  await expect(page.locator(".dc-tool-btn")).toHaveCount(13);
  await expect(page.locator("#dc-canvas")).toBeVisible();
  await expect(page.locator(".dc-frame-title b")).toHaveText("Body page 3");
  await expect(page.locator("#dc-compose-stats")).toContainText("0 overset");

  await page.locator('[data-action="dock-tab"][data-tab="pages"]').click();
  await expect(page.locator(".dc-parent-card")).toHaveCount(2);
  await expect(page.locator(".dc-page-thumb")).toHaveCount(6);
  await expect(page.locator(".dc-page-thumb.is-active")).toHaveCount(1);

  expect(errors).toEqual([]);
});

test("rulers render through Ruler and follow zoom", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(DESIGNCRAFT_URL);

  const top = page.locator("#dc-ruler-top .lg-ruler");
  const left = page.locator("#dc-ruler-left .lg-ruler");
  await expect(top).toBeVisible();
  await expect(left).toBeVisible();
  await expect(page.locator("#dc-ruler-top .lg-ruler__tick")).not.toHaveCount(0);
  // 选中框在两条标尺上都有一处高亮区间
  await expect(page.locator("#dc-ruler-top .lg-ruler__range")).toHaveCount(1);
  await expect(page.locator("#dc-ruler-left .lg-ruler__range")).toHaveCount(1);

  const before = (await page.locator("#dc-ruler-top .lg-ruler__label").allTextContents()).join(",");
  await page.locator(".dc-status-slider").evaluate((el: HTMLInputElement) => {
    el.value = "160";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect
    .poll(async () => (await page.locator("#dc-ruler-top .lg-ruler__label").allTextContents()).join(","))
    .not.toBe(before);

  expect(errors).toEqual([]);
});

test("text wrap reflows the threaded story and undo restores it", async ({ page }) => {
  await page.goto(DESIGNCRAFT_URL);
  await page.keyboard.press("Escape");
  await page.locator('[data-action="select-frame"][data-frame-id="frame-pull-quote"]').click();
  await expect(page.locator(".dc-frame-title b")).toHaveText("Pull quote");
  await expect(page.locator(".dc-wrap-btn.is-active")).toHaveAttribute("data-mode", "box");

  const before = await composeStats(page).innerText();
  await page.locator('[data-action="wrap-mode"][data-mode="none"]').click();
  await expect(composeStats(page)).not.toHaveText(before);
  await page.keyboard.press("Control+z");
  await expect(composeStats(page)).toHaveText(before);
});

test("story editor edits copy and recomposes the layout", async ({ page }) => {
  await page.goto(DESIGNCRAFT_URL);
  await page.evaluate(() => window.designcraft?.run({ command: "select", id: "frame-colour-quote" }));
  await page.locator('[data-action="story-editor"]').click();
  await expect(page.locator(".dc-modal h2")).toHaveText("Story Editor");

  const textarea = page.locator("[data-story-text='0']");
  await textarea.fill("Two inks, one grid, and a great deal of silence.");
  await page.locator("[data-story-apply]").click();
  await expect(page.locator(".dc-toast")).toContainText("Story updated");

  await page.locator('[data-action="story-editor"]').click();
  await expect(page.locator("[data-story-text='0']")).toHaveValue("Two inks, one grid, and a great deal of silence.");
});

test("paragraph styles apply from the Styles panel", async ({ page }) => {
  await page.goto(DESIGNCRAFT_URL);
  await page.evaluate(() => window.designcraft?.run({ command: "select", id: "frame-headline" }));
  await page.locator('[data-action="dock-tab"][data-tab="styles"]').click();
  await page.locator('[data-action="apply-style"][data-style-id="style-deck"]').click();
  await expect(page.locator(".dc-toast")).toContainText("Applied");
  await page.locator('[data-action="dock-tab"][data-tab="properties"]').click();
  await expect(page.locator("[data-style-select]")).toHaveValue("style-deck");
  await page.keyboard.press("Control+z");
  await expect(page.locator("[data-style-select]")).toHaveValue("style-headline");
});

test("pages can be added, navigated and deleted", async ({ page }) => {
  await page.goto(DESIGNCRAFT_URL);
  await page.locator('[data-action="dock-tab"][data-tab="pages"]').click();
  await expect(page.locator(".dc-page-thumb")).toHaveCount(6);

  await page.locator(".dc-page-thumb").first().click();
  await expect(page.locator("#dc-status-spread")).toHaveText("1");

  await page.locator('[data-action="page-add"]').click();
  await expect(page.locator(".dc-page-thumb")).toHaveCount(7);
  await page.locator('[data-action="page-delete"]').click();
  await expect(page.locator(".dc-page-thumb")).toHaveCount(6);
});

test("export writes a selectable-text PDF", async ({ page }) => {
  await page.goto(DESIGNCRAFT_URL);
  await page.locator('[data-action="export-view"]').click();
  await expect(page.locator(".dc-export")).toBeVisible();
  await expect(page.locator('[data-export-preset="pdf"]')).toHaveClass(/is-active/);

  const downloadPromise = page.waitForEvent("download", { timeout: 20_000 });
  await page.locator("[data-export-start]").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  await expect(page.locator("#dc-export-status")).toContainText("Export complete", { timeout: 20_000 });

  await page.locator("[data-export-back]").click();
  await expect(page.locator(".dc-body")).toBeVisible();
});

test("agent console answers JSON commands", async ({ page }) => {
  await page.goto(DESIGNCRAFT_URL);
  await page.locator('[data-action="agent-console"]').first().click();
  await expect(page.locator(".dc-modal h2")).toHaveText("Agent Console");
  await page.locator("[data-agent-run]").click();
  await expect(page.locator("[data-agent-output]")).toContainText("Quarterly", { timeout: 10_000 });
});

test("menus and preview mode are wired", async ({ page }) => {
  await page.goto(DESIGNCRAFT_URL);
  await page.locator('[data-menu="file"]').click();
  await expect(page.locator(".lg-popup-menu")).toBeVisible();
  await expect(page.locator(".lg-popup-menu__item", { hasText: "Export…" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.keyboard.press("w");
  await expect(page.locator('[data-action="toggle-preview"]')).toHaveClass(/is-active/);
  await page.keyboard.press("w");
  await expect(page.locator('[data-action="toggle-preview"]')).not.toHaveClass(/is-active/);
});
