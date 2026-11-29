import { expect as baseExpect, test, type Page } from "@playwright/test";
import { fileURLToPath } from "node:url";

const expect = baseExpect.configure({ timeout: 15_000 });

test.describe.configure({ timeout: 60_000 });

const EFFECTCRAFT_URL = process.env.LITEGUI_EFFECTCRAFT_URL ?? "http://127.0.0.1:5190/";
const fixture = fileURLToPath(new URL("../fixtures/effectcraft-frame.png", import.meta.url));

async function gotoApp(page: Page): Promise<void> {
  await page.goto(EFFECTCRAFT_URL);
  await page.waitForFunction(() => document.documentElement.dataset.ecReady === "1");
  await expect(page.locator(".ec-layer-row").first()).toBeVisible();
}

test("effectcraft mounts the compositor workspace", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));

  await gotoApp(page);

  await expect(page.locator(".ec-topbar")).toBeVisible();
  await expect(page.locator(".ec-tool-btn")).toHaveCount(13);
  await expect(page.locator(".ec-comp-card")).toHaveCount(4);
  await expect(page.locator(".ec-layer-row")).toHaveCount(10);
  await expect(page.locator("#ec-stage")).toBeVisible();
  await expect(page.locator(".ec-viewer-comp")).toHaveText("EFFECTCRAFT — Title");
  await expect(page.locator('.ec-right [data-rtab="controls"]')).toContainText("Effect Controls");
  await expect(page.locator("#ec-left-tabs")).toContainText("Effects");
  expect(errors).toEqual([]);
});

test("transport plays, pauses and scrubs the composition", async ({ page }) => {
  await gotoApp(page);
  const time = page.locator("#ec-timecode");
  const before = await time.innerText();

  await page.keyboard.press("Space");
  await expect(time).not.toHaveText(before, { timeout: 4000 });
  await page.keyboard.press("Space");

  const paused = await time.innerText();
  await page.waitForTimeout(400);
  await expect(time).toHaveText(paused);

  const ruler = page.locator("#ec-ruler");
  const box = await ruler.boundingBox();
  const zoom = Number(await ruler.getAttribute("data-zoom"));
  expect(box).not.toBeNull();
  if (!box) return;
  await page.mouse.click(box.x + 3 * zoom + 2, box.y + 10);
  await expect(page.locator("#ec-timecode")).toContainText("00:00:03");
});

test("layer selection, property editing and undo are wired", async ({ page }) => {
  await gotoApp(page);

  await page.locator('.ec-layer-row[data-layer="layer-title"]').click();
  await expect(page.locator("[data-layer-name]")).toHaveValue("EFFECTCRAFT");
  await expect(page.locator(".ec-right-meta")).toContainText("Text");

  const opacity = page.locator('[data-prop="opacity"]');
  await opacity.fill("40");
  await opacity.press("Enter");
  await expect(opacity).toHaveValue("40");

  await page.keyboard.press("Control+z");
  await expect(page.locator('[data-prop="opacity"]')).toHaveValue("100");
});

test("effects library adds effects and exposes live parameters", async ({ page }) => {
  await gotoApp(page);

  await page.locator('.ec-layer-row[data-layer="layer-title"]').click();
  await page.locator('.ec-right [data-rtab="controls"]').click();
  const before = await page.locator(".ec-effect-card").count();
  await page.locator('[data-ltab="effects"]').click();
  await page.locator('[data-effect-id="vignette"]').click();

  await expect(page.locator(".ec-effect-card")).toHaveCount(before + 1);
  const output = page.locator('[data-fxout]').first();
  await expect(output).toBeVisible();

  const slider = page.locator("[data-fx-param]").first();
  await slider.evaluate((element: HTMLInputElement) => {
    element.value = "32";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(output).toHaveText("32px");
});

test("keyframes, graph editor and expressions are available", async ({ page }) => {
  await gotoApp(page);

  await page.locator('.ec-layer-row[data-layer="layer-title"]').click();
  await expect.poll(() => page.locator(".ec-kf").count()).toBeGreaterThan(0);
  const keyframes = await page.locator(".ec-kf").count();
  await page.locator('[data-action="add-key"][data-key="positionX"]').click();
  await expect(page.locator(".ec-kf")).toHaveCount(keyframes + 1);

  await expect(page.locator("#ec-graph-wrap")).toBeVisible();
  await page.locator('[data-action="toggle-graph"]').first().click();
  await expect(page.locator("#ec-graph-wrap")).toBeHidden();

  await page.locator('.ec-layer-row[data-layer="layer-embers"]').click();
  await expect(page.locator('[data-expression="positionX"]')).toBeVisible();
  await expect(page.locator('[data-expression="positionX"]')).toHaveValue(/wiggle/);
});

test("3D showcase composition mounts a camera", async ({ page }) => {
  await gotoApp(page);

  await page.locator('[data-comp-id="comp-3d"]').click();
  await expect(page.locator(".ec-viewer-comp")).toHaveText("3D Showcase");
  await expect(page.locator(".ec-3d-chip")).toBeVisible();
  await expect(page.locator('.ec-layer-row[data-layer="layer-camera"]')).toContainText("Camera 1");
});

test("render queue produces a contact sheet and project download", async ({ page }) => {
  await gotoApp(page);

  await page.locator('[data-action="queue-add"]').first().click();
  await expect(page.locator(".ec-queue-item")).toHaveCount(1);

  const downloads: string[] = [];
  page.on("download", download => downloads.push(download.suggestedFilename()));
  await page.locator('[data-action="queue-render-all"]').click();
  await expect(page.locator(".ec-status--complete")).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => downloads.length, { timeout: 15_000 }).toBe(2);
  expect(downloads.some(name => name.endsWith(".png"))).toBe(true);
  expect(downloads.some(name => name.endsWith(".json"))).toBe(true);
});

test("importing a still image adds a footage layer", async ({ page }) => {
  await gotoApp(page);

  const before = await page.locator(".ec-layer-row").count();
  await page.setInputFiles('input[accept="image/*"]', fixture);
  await expect(page.locator(".ec-layer-row").first()).toContainText("effectcraft-frame.png");
  await expect(page.locator(".ec-layer-row")).toHaveCount(before + 1);
  await expect(page.locator(".ec-layer-row").first()).toContainText("effectcraft-frame.png");
});
