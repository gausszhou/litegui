import { expect, test, type Page } from "@playwright/test";

const TEXTURECRAFT_URL = process.env.LITEGUI_TEXTURECRAFT_URL ?? "http://127.0.0.1:5185/";

type PickResult = { part: string; textured: boolean; u: number; v: number } | null;

interface TextureCraftDebug {
  mode: () => string;
  strokes: () => number;
  undoCount: () => number;
  redoCount: () => number;
  activeSet: () => string;
  activeLayer: () => string | null;
  layerNames: () => string[];
  webgl: () => boolean;
  textureHash: () => number;
  pickAt: (x: number, y: number) => PickResult;
  undo: () => void;
  redo: () => void;
}

declare global {
  interface Window {
    __texturecraft?: TextureCraftDebug;
  }
}

async function openApp(page: Page, suffix = ""): Promise<void> {
  await page.goto(`${TEXTURECRAFT_URL}${suffix}`);
  await page.waitForSelector('[data-ready="1"]');
  await expect(page.locator(".tc-app")).toBeVisible();
}

async function findPaintPoint(page: Page): Promise<{ x: number; y: number }> {
  const box = await page.locator('[data-viewport="3d"]').boundingBox();
  if (!box) throw new Error("3D canvas is missing");
  for (const fx of [0.5, 0.62, 0.38, 0.72, 0.28]) {
    for (const fy of [0.42, 0.55, 0.32, 0.65]) {
      const x = box.x + box.width * fx;
      const y = box.y + box.height * fy;
      const pick = await page.evaluate(([px, py]: [number, number]) => window.__texturecraft?.pickAt(px, py) ?? null, [
        x,
        y
      ] as [number, number]);
      if (pick?.textured) return { x, y };
    }
  }
  throw new Error("No textured area found on the model");
}

test("texturecraft mounts the painting workspace", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await openApp(page);

  await expect(page.locator(".tc-menubar__item")).toHaveCount(6);
  await expect(page.locator(".tc-mode-label")).toHaveText("Painting");
  await expect(page.locator(".tc-asset")).toHaveCount(18);
  await expect(page.locator(".tc-set")).toHaveCount(3);
  await expect(page.locator(".tc-set.is-active")).toContainText("Plastic shell");
  await expect(page.locator(".tc-layer")).toHaveCount(13);
  await expect(page.locator('[data-viewport="3d"]')).toHaveCount(1);
  await expect(page.locator('[data-viewport="3d"]')).toBeVisible();
  await expect(page.locator('[data-viewport="2d"]')).toBeVisible();
  await expect(page.locator("#tc-status-version")).toContainText("0.2.0");
  await expect(page.locator("#tc-layer-memory")).toContainText("MB");
  expect(errors).toEqual([]);
});

test("paints across the model and undoes the stroke", async ({ page }) => {
  await openApp(page);
  const webgl = await page.evaluate(() => window.__texturecraft!.webgl());
  test.skip(!webgl, "WebGL2 is required for 3D painting");
  const before = await page.evaluate(() => window.__texturecraft!.textureHash());
  const point = await findPaintPoint(page);

  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 34, point.y + 18, { steps: 6 });
  await page.mouse.move(point.x + 64, point.y + 30, { steps: 6 });
  await page.mouse.up();

  await expect.poll(() => page.evaluate(() => window.__texturecraft!.strokes())).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => window.__texturecraft!.undoCount())).toBe(1);
  const after = await page.evaluate(() => window.__texturecraft!.textureHash());
  expect(after).not.toBe(before);

  await page.keyboard.press("Control+z");
  await expect.poll(() => page.evaluate(() => window.__texturecraft!.undoCount())).toBe(0);
  await expect.poll(() => page.evaluate(() => window.__texturecraft!.textureHash())).toBe(before);
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(() => page.evaluate(() => window.__texturecraft!.redoCount())).toBe(0);
});

test("texture sets, layers and the 2D view are wired", async ({ page }) => {
  await openApp(page);
  await page.locator('[data-set="carry-handle"]').click();
  await expect.poll(() => page.evaluate(() => window.__texturecraft!.activeSet())).toBe("carry-handle");
  await expect(page.locator(".tc-set.is-active")).toContainText("Carry handle");

  const before = (await page.evaluate(() => window.__texturecraft!.layerNames())).length;
  await page.locator('[data-act="add-paint"]').click();
  await expect.poll(() => page.evaluate(() => window.__texturecraft!.layerNames().length)).toBe(before + 1);
  await expect(page.locator(".tc-layer.is-active")).toContainText("Paint layer 1");

  await page.locator('[data-set="plastic-shell"]').click();
  const view = await page.locator('[data-viewport="2d"]').boundingBox();
  if (!view) throw new Error("2D view is missing");
  await page.mouse.move(view.x + view.width * 0.48, view.y + view.height * 0.48);
  await page.mouse.down();
  await page.mouse.move(view.x + view.width * 0.56, view.y + view.height * 0.54, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__texturecraft!.strokes())).toBeGreaterThan(0);

  await page.locator('[data-layer-tab="settings"]').click();
  await expect(page.locator(".tc-settings")).toContainText("Texture size");
  await expect(page.locator(".tc-settings")).toContainText("Normal map format");
});

test("bake, render and export modes open their panels", async ({ page }) => {
  await openApp(page);
  await page.keyboard.press("F8");
  await expect(page.locator("#tc-options")).toBeHidden();
  await expect(page.locator("#tc-bakebar")).toBeVisible();
  await expect(page.locator("#tc-bake-button")).toContainText("Bake selected textures (3)");
  await page.locator("#tc-bake-button").click();
  await expect(page.locator("#tc-bake-button")).toContainText("Rebake selected textures (3)", { timeout: 8000 });
  await expect
    .poll(() => page.evaluate(() => window.__texturecraft!.layerNames().includes("Ambient occlusion")))
    .toBe(true);

  await page.keyboard.press("F10");
  await expect(page.locator("#tc-render-card")).toBeVisible();
  await expect(page.locator("#tc-render-card")).toContainText("RENDERING");
  await expect(page.locator("#tc-render-card")).toContainText("samples");
  await page.locator("#tc-render-card [data-act='return-painting']").click();
  await expect(page.locator("#tc-render-card")).toBeHidden();

  await page.keyboard.press("Control+Shift+E");
  await expect(page.locator(".tc-export")).toBeVisible();
  await expect(page.locator(".tc-export__tab")).toHaveCount(3);
  await page.locator('[data-export-tab="list"]').click();
  await expect(page.locator(".tc-export__file").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".tc-export")).toBeHidden();
});

test("theme and panel toggles update the workbench", async ({ page }) => {
  await openApp(page);
  await page.locator('[data-menu="window"]').click();
  await page.locator(".lg-popup-menu__item", { hasText: "Light theme" }).click();
  await expect(page.locator(".tc-app")).toHaveAttribute("data-theme", "light");

  await page.locator('[data-panel-toggle="assets"]').first().click();
  await expect(page.locator("#tc-left")).toBeHidden();
  await page.locator('[data-panel-toggle="assets"]').first().click();
  await expect(page.locator("#tc-left")).toBeVisible();

  await page.locator('[data-view-layout="2d"]').click();
  await expect(page.locator('[data-viewport="3d"]')).toBeHidden();
  await page.locator('[data-view-layout="split"]').click();
  await expect(page.locator('[data-viewport="3d"]')).toBeVisible();
});

test("degrades to a 2D preview when WebGL2 is unavailable", async ({ page }) => {
  await openApp(page, "?nogl=1");
  await expect(page.locator(".tc-fallback-note")).toBeVisible();
  await expect(page.locator(".tc-app")).toHaveAttribute("data-webgl", "0");
  await expect(page.locator("#tc-status-version")).toContainText("WebGL2 unavailable");
  await expect(page.locator(".tc-layer")).toHaveCount(13);
  expect(await page.evaluate(() => window.__texturecraft!.webgl())).toBe(false);

  const view = await page.locator('[data-viewport="2d"]').boundingBox();
  if (!view) throw new Error("2D view is missing");
  await page.mouse.move(view.x + view.width * 0.48, view.y + view.height * 0.48);
  await page.mouse.down();
  await page.mouse.move(view.x + view.width * 0.56, view.y + view.height * 0.55, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__texturecraft!.strokes())).toBeGreaterThan(0);

  await page.keyboard.press("F10");
  await expect(page.locator("#tc-render-card")).toBeVisible();
  await expect(page.locator("#tc-render-card")).toContainText("RENDERING");
});
