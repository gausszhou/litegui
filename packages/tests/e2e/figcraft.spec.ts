import { expect, test } from "@playwright/test";

const FIGCRAFT_URL = process.env.LITEGUI_FIGCRAFT_URL ?? "http://127.0.0.1:5194/";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
});

test("figcraft mounts the interface design workbench", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));

  await page.goto(FIGCRAFT_URL);

  await expect(page.locator(".fc-topbar")).toBeVisible();
  await expect(page.locator(".fc-rail__item")).toHaveCount(4);
  await expect(page.locator(".fc-world > .fc-node")).toHaveCount(3);
  await expect(page.locator(".fc-frame-label")).toHaveCount(3);
  await expect(page.locator(".fc-layer-row")).toHaveCount(3);
  await expect(page.locator(".fc-right-tab")).toHaveCount(3);
  await expect(page.locator(".fc-status")).toContainText("个图层");
  await expect(page.locator(".fc-toolbar-pill")).toBeVisible();

  expect(errors).toEqual([]);
});

test("layer selection, inspector editing and undo work", async ({ page }) => {
  await page.goto(FIGCRAFT_URL);

  await page.locator(".fc-layer-row", { hasText: "Home — Light" }).click();
  await expect(page.locator(".fc-inspector")).toContainText("位置与尺寸");

  const xRow = page.locator('.fc-inspector .lg-property-panel__row[data-key="x"]');
  const xInput = xRow.locator("input");
  await expect(xInput).toHaveValue("0");
  await xInput.fill("40");
  await xInput.press("Enter");
  await expect(page.locator('.fc-inspector .lg-property-panel__row[data-key="x"] input')).toHaveValue("40");

  await page.keyboard.press("Control+z");
  await expect(page.locator('.fc-inspector .lg-property-panel__row[data-key="x"] input')).toHaveValue("0");
});

test("shape tool creates a frame-level rectangle and undo removes it", async ({ page }) => {
  await page.goto(FIGCRAFT_URL);

  const canvas = await page.locator(".fc-canvas").boundingBox();
  expect(canvas).not.toBeNull();
  if (!canvas) return;

  const rows = page.locator(".fc-layer-row");
  await expect(rows).toHaveCount(3);

  await page.click("[data-tool-button='rect']");
  await page.mouse.move(canvas.x + 90, canvas.y + canvas.height - 150);
  await page.mouse.down();
  await page.mouse.move(canvas.x + 210, canvas.y + canvas.height - 90, { steps: 6 });
  await page.mouse.up();

  await expect(rows).toHaveCount(4);
  await page.keyboard.press("Control+z");
  await expect(rows).toHaveCount(3);
});

test("prototype connections and presentation navigation work", async ({ page }) => {
  await page.goto(FIGCRAFT_URL);

  await page.getByRole("button", { name: "原型" }).click();
  await expect(page.locator(".fc-flow-row")).toHaveCount(3);
  await expect(page.locator(".fc-flow-layer")).toHaveCount(1);

  await page.locator(".fc-button", { hasText: "播放原型" }).click();
  await expect(page.locator(".fc-presentation")).toBeVisible();
  await expect(page.locator(".fc-present__name")).toHaveText("Home — Light");

  await page.locator(".fc-hotspot").first().click();
  await expect(page.locator(".fc-present__name")).toHaveText("Trail — Light");

  await page.keyboard.press("Escape");
  await expect(page.locator(".fc-presentation")).toHaveCount(0);
});

test("components page renders variants and dev mode generates code", async ({ page }) => {
  await page.goto(FIGCRAFT_URL);

  await page.getByRole("button", { name: "Components", exact: true }).click();
  await expect(page.locator(".fc-world .fc-node--component")).toHaveCount(20);

  await page.locator(".fc-layer-row", { hasText: "Foundations" }).click();
  await page.getByRole("button", { name: "开发", exact: true }).click();
  await expect(page.locator(".fc-code-block")).toContainText("position: relative");

  await page.locator(".fc-code-tab", { hasText: "React" }).click();
  await expect(page.locator(".fc-code-block")).toContainText("className");
});

test("inspector tabs render PropertyPanel sections for page and selection", async ({ page }) => {
  await page.goto(FIGCRAFT_URL);

  const panel = page.locator(".fc-inspector.lg-property-panel");
  await expect(panel).toHaveCount(1);
  await expect(panel.locator(".lg-property-panel__section-title")).toHaveText(["页面", "快速开始", "文件信息"]);

  await page.locator(".fc-layer-row", { hasText: "Home — Light" }).click();
  await expect(panel.locator(".lg-property-panel__section-title")).toHaveText([
    "对齐",
    "位置与尺寸",
    "自动布局",
    "外观",
    "填充",
    "描边",
    "效果",
    "导出"
  ]);
});
