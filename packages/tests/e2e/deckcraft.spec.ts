import { expect, test, type Page } from "@playwright/test";

// 端口需与 packages/tests/playwright.config.ts 中的 DECKCRAFT_URL、apps/deckcraft/vite.config.ts 保持一致。
const DECKCRAFT_URL = process.env.LITEGUI_DECKCRAFT_URL ?? "http://127.0.0.1:5193/";

async function openDeck(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(DECKCRAFT_URL);
  // 防止端口漂移后误测到别的 app（例如旧的 5182 是 PdfCraft）。
  // 运行时标题会带上当前演示文稿名：`LiteGUI - DeckCraft — <deck>`
  await expect(page).toHaveTitle(/^LiteGUI - DeckCraft/);
  await expect(page.locator(".dc-canvas")).toBeVisible({ timeout: 10_000 });
  return errors;
}

async function state(page: Page): Promise<any> {
  return page.evaluate(() => (window as unknown as { deckcraft: { state: unknown } }).deckcraft.state);
}

async function clickCanvas(page: Page, xFraction: number, yFraction: number): Promise<void> {
  const canvas = page.locator(".dc-canvas");
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  await page.mouse.click(box.x + box.width * xFraction, box.y + box.height * yFraction);
}

test("mounts the slide editor with the demo deck", async ({ page }) => {
  const errors = await openDeck(page);
  await expect(page.locator(".dc-tab")).toHaveCount(10);
  await expect(page.locator(".dc-slide-row")).toHaveCount(8);
  await expect(page.locator("#dc-title")).toHaveValue("Northern Lights");
  await expect(page.locator(".dc-status__slide")).toHaveText("Slide 4 of 8");
  await expect(page.locator(".dc-notes__input")).toHaveValue(/Solar wind hits the magnetosphere/);
  expect(errors).toEqual([]);
});

test("selecting a shape exposes the contextual tab and format pane", async ({ page }) => {
  await openDeck(page);
  await clickCanvas(page, 0.42, 0.52);

  await expect(page.locator('[data-tab="shapeFormat"]')).toBeVisible();
  await page.locator('[data-tab="shapeFormat"]').click();
  await page.locator('[data-action="toggleInspector"]').first().click();
  await expect(page.locator(".dc-inspector")).toBeVisible();
  await expect(page.locator(".dc-insp-head__title")).toHaveText("Format Shape");
  // 分区由 PropertyPanel 渲染：6 个 section（Fill/Line/Effects/Size & position/Arrange/Animation）
  await expect(page.locator(".dc-insp-panel .lg-property-panel__section")).toHaveCount(6);

  const before = await state(page);
  expect(before.selection.length).toBe(1);
  await page.locator('[data-insp="fillKind"][data-value="solid"]').click();
  const after = await state(page);
  expect(after.deck.slides[3].elements.find((element: any) => element.id === after.selection[0]).fill.kind).toBe(
    "solid"
  );
});

test("inserts a shape from the gallery and undoes it", async ({ page }) => {
  await openDeck(page);
  const before = (await state(page)).deck.slides[3].elements.length;

  await page.locator('[data-tab="insert"]').click();
  await page.locator('[data-menu="insertShapes"]').click();
  await expect(page.locator(".dc-shape-surface")).toBeVisible();
  await page.locator('.dc-shape-tile[data-shape="star5"]').click();

  const inserted = await state(page);
  expect(inserted.deck.slides[3].elements).toHaveLength(before + 1);
  await page.keyboard.press("Control+z");
  const undone = await state(page);
  expect(undone.deck.slides[3].elements).toHaveLength(before);
});

test("switches themes, adds slides and restores with undo", async ({ page }) => {
  await openDeck(page);
  await page.locator('[data-tab="design"]').click();
  await page.locator('[data-theme="ember"]').click();
  await expect.poll(async () => (await state(page)).deck.themeId).toBe("ember");
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await state(page)).deck.themeId).toBe("northern");

  await page.locator('[data-tab="home"]').click();
  await page.locator('[data-action="newSlide"]').click();
  await expect(page.locator(".dc-slide-row")).toHaveCount(9);
  await page.keyboard.press("Control+z");
  await expect(page.locator(".dc-slide-row")).toHaveCount(8);
});

test("edits text on the canvas", async ({ page }) => {
  await openDeck(page);
  const canvas = page.locator(".dc-canvas");
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  await page.mouse.dblclick(box.x + box.width * 0.42, box.y + box.height * 0.52);
  const editor = page.locator(".dc-canvas-editor");
  await expect(editor).toBeVisible();
  await editor.fill("Solar wind (edited)");
  await page.mouse.click(box.x + box.width * 0.85, box.y + box.height * 0.85);
  await expect(editor).toBeHidden();

  const edited = await state(page);
  const shape = edited.deck.slides[3].elements.find((element: any) => element.text?.content === "Solar wind (edited)");
  expect(shape).toBeTruthy();
});

test("toggles sorter, reading and dark mode", async ({ page }) => {
  await openDeck(page);
  await page.locator('[data-status="viewSorter"]').click();
  await expect(page.locator(".dc-sorter-item")).toHaveCount(8);
  await page.locator('[data-status="viewReading"]').click();
  await expect(page.locator(".dc-reading__canvas")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".dc-view--normal")).toBeVisible();

  await page.locator('[data-tab="view"]').click();
  await page.locator('[data-action="toggleDark"]').click();
  await expect(page.locator("html")).toHaveClass(/dc-dark/);
});

test("presents the deck and shows presenter view", async ({ page }) => {
  await openDeck(page);
  await page.keyboard.press("F5");
  await expect(page.locator(".dc-show")).toBeVisible();
  await expect(page.locator('[data-show="toolbar-counter"]')).toHaveText("1 / 8");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('[data-show="toolbar-counter"]')).toHaveText("2 / 8");
  await page.keyboard.press("Escape");
  await expect(page.locator(".dc-show")).toHaveCount(0);

  await page.locator('[data-tab="slideshow"]').click();
  await page.locator('[data-action="showPresenter"]').click();
  await expect(page.locator(".dc-presenter")).toBeVisible();
  await expect(page.locator('[data-show="notes"]')).toContainText("Solar wind hits the magnetosphere");
  await page.keyboard.press("Escape");
  await expect(page.locator(".dc-show")).toHaveCount(0);
});
