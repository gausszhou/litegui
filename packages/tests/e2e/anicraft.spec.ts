import { expect, test, type Page } from "@playwright/test";

const ANICRAFT_URL = process.env.LITEGUI_ANICRAFT_URL ?? "http://127.0.0.1:5187/";

/** 舞台坐标 → 页面坐标（默认缩放下画板居中）。 */
async function stagePoint(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  const canvas = await page.locator(".ac-stage__canvas").boundingBox();
  if (!canvas) throw new Error("stage canvas not found");
  const zoomText = await page.locator(".ac-stage__zoom").innerText();
  const zoom = Number.parseInt(zoomText, 10) / 100;
  const sizeText = await page.locator("#ac-doc-size").innerText();
  const [width, height] = sizeText.split("×").map(part => Number.parseInt(part, 10));
  const offsetX = Math.round((canvas.width - width * zoom) / 2);
  const offsetY = Math.round((canvas.height - height * zoom) / 2);
  return { x: canvas.x + offsetX + x * zoom, y: canvas.y + offsetY + y * zoom };
}

test("anicraft mounts the vector animation workspace", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));

  await page.goto(ANICRAFT_URL);

  await expect(page.locator(".ac-menubar__item")).toHaveCount(8);
  await expect(page.locator(".ac-tool")).toHaveCount(17);
  await expect(page.locator(".ac-tl-layer")).toHaveCount(5);
  await expect(page.locator(".ac-tl-span")).toHaveCount(10);
  await expect(page.locator("#ac-stage-slot canvas")).toBeVisible();
  await expect(page.locator(".ac-status .lg-status-bar__left")).toContainText("Welcome to AniCraft");
  await expect(page.locator("#ac-doc-size")).toHaveText("1280 × 720 px");
  await expect(page.locator(".ac-library__item")).toHaveCount(2);
  await expect(page.locator(".ac-section--properties")).toContainText("Frame 1 · Ball");

  expect(errors).toEqual([]);
});

test("playback runs the timeline and the playhead can be scrubbed", async ({ page }) => {
  await page.goto(ANICRAFT_URL);
  const frame = page.locator("#ac-tl-frame");
  await expect(frame).toHaveText("1");

  await page.locator(".ac-stage__canvas").click({ position: { x: 6, y: 6 } });
  await page.keyboard.press("Enter");
  await expect(frame).not.toHaveText("1", { timeout: 5000 });
  await page.keyboard.press("Enter");
  const paused = await frame.innerText();
  await page.waitForTimeout(300);
  await expect(frame).toHaveText(paused);

  const ruler = await page.locator(".ac-tl-ruler").boundingBox();
  expect(ruler).not.toBeNull();
  if (!ruler) return;
  await page.mouse.click(ruler.x + 24 * 11 - 3, ruler.y + 10);
  await expect(frame).toHaveText("24");
});

test("frame commands insert and remove keyframes with undo", async ({ page }) => {
  await page.goto(ANICRAFT_URL);

  const ruler = await page.locator(".ac-tl-ruler").boundingBox();
  expect(ruler).not.toBeNull();
  if (!ruler) return;
  await page.mouse.click(ruler.x + 6 * 11 - 3, ruler.y + 10);
  await expect(page.locator("#ac-tl-frame")).toHaveText("6");

  const before = await page.locator(".ac-tl-span").count();
  await page.keyboard.press("F6");
  await expect(page.locator(".ac-tl-span")).toHaveCount(before + 1);
  await expect(page.locator(".ac-history__item")).toHaveCount(2);

  await page.keyboard.press("Control+z");
  await expect(page.locator(".ac-tl-span")).toHaveCount(before);

  await page.keyboard.press("Control+Shift+z");
  await expect(page.locator(".ac-tl-span")).toHaveCount(before + 1);
});

test("selecting the ball exposes symbol properties and edits are undoable", async ({ page }) => {
  await page.goto(ANICRAFT_URL);

  const ball = await stagePoint(page, 200, 250);
  await page.mouse.click(ball.x, ball.y);
  await expect(page.locator(".ac-section--properties")).toContainText("Ball instance (Graphic · Ball)");
  await expect(page.locator(".ac-section--properties")).toContainText("Looping");
  await expect(page.locator(".ac-breadcrumb")).toContainText("Ball (Graphic)");

  const position = page.locator(".ac-field", { hasText: "Position" }).locator("input").first();
  await position.fill("260");
  await position.press("Enter");
  await expect(position).toHaveValue("260");

  await page.keyboard.press("Control+z");
  await expect(page.locator(".ac-field", { hasText: "Position" }).locator("input").first()).toHaveValue("200");
});

test("command palette finds and runs timeline commands", async ({ page }) => {
  await page.goto(ANICRAFT_URL);

  const ruler = await page.locator(".ac-tl-ruler").boundingBox();
  expect(ruler).not.toBeNull();
  if (!ruler) return;
  await page.mouse.click(ruler.x + 5 * 11 + 4, ruler.y + 10);

  await page.keyboard.press("Control+k");
  await expect(page.locator(".ac-palette")).toBeVisible();
  await page.fill(".ac-palette .lg-command-palette__input", "key");
  await expect(page.locator(".ac-palette .lg-command-palette__label").first()).toContainText("Keyframe");

  const before = await page.locator(".ac-tl-span").count();
  await page.keyboard.press("Enter");
  await expect(page.locator(".ac-palette")).toBeHidden();
  await expect(page.locator(".ac-tl-span")).toHaveCount(before + 1);
});

test("layers can be added, renamed and drawn on", async ({ page }) => {
  await page.goto(ANICRAFT_URL);

  await page.locator('[data-layer-action="add"]').click();
  await expect(page.locator(".ac-tl-layer")).toHaveCount(6);
  await expect(page.locator(".ac-tl-layer").first()).toContainText("Layer 6");

  const name = page.locator(".ac-tl-layer__name").first();
  await name.dblclick();
  const input = page.locator(".ac-tl-rename");
  await input.fill("Foreground");
  await input.press("Enter");
  await expect(page.locator(".ac-tl-layer").first()).toContainText("Foreground");

  await page.locator('[data-tool="rect"]').click();
  const start = await stagePoint(page, 300, 300);
  const end = await stagePoint(page, 480, 420);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".ac-section--properties")).toContainText("Shape");
  await expect(page.locator(".ac-history__item").last()).toContainText("Draw rectangle");
});

test("project and PNG export produce downloads", async ({ page }) => {
  await page.goto(ANICRAFT_URL);

  const projectDownload = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  expect((await projectDownload).suggestedFilename()).toBe("sample-animation.anicraft");

  const pngDownload = page.waitForEvent("download");
  await page.keyboard.press("Control+Shift+e");
  expect((await pngDownload).suggestedFilename()).toBe("sample-animation-frame-1.png");
});

test("onion skin and tool shortcuts are wired", async ({ page }) => {
  await page.goto(ANICRAFT_URL);

  await page.locator("#ac-onion").check();
  await expect(page.locator("#ac-onion")).toBeChecked();
  await expect(page.locator(".ac-status .lg-status-bar__left")).toContainText("Onion skin on");

  await page.keyboard.press("p");
  await expect(page.locator('.ac-tool[data-tool="pen"]')).toHaveClass(/is-active/);
  await page.keyboard.press("Escape");
});
