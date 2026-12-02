import { expect, test } from "@playwright/test";

const MATERIALCRAFT_URL = process.env.LITEGUI_MATERIALCRAFT_URL ?? "http://127.0.0.1:5192/";

async function open(page: import("@playwright/test").Page): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => window.localStorage.clear());
  await page.goto(MATERIALCRAFT_URL);
  await expect(page.locator(".mc-app")).toBeVisible();
  return errors;
}

test("materialcraft mounts the node graph workspace", async ({ page }) => {
  const errors = await open(page);

  await expect(page.locator(".mc-menubar__item")).toHaveCount(5);
  await expect(page.locator("#mc-toolbar .mc-tool")).toHaveCount(15);
  await expect(page.locator(".mc-tree__row")).toHaveCount(7);
  await expect(page.locator(".mc-node").first()).toBeVisible();
  await expect(page.locator(".mc-node").nth(0)).toBeVisible();
  await expect(page.locator("#mc-view3d-tabs button")).toHaveCount(5);
  await expect(page.locator("#mc-3d-canvas")).toBeVisible();
  await expect(page.locator(".mc-preview2d__canvas")).toBeVisible();
  await expect(page.locator("#mc-2d-title")).toContainText("2D VIEW");
  await expect(page.locator(".mc-props__title")).toBeVisible();
  await expect(page.locator(".mc-statusbar")).toContainText("Engine: CPU");
  expect(errors).toEqual([]);
});

test("selecting nodes updates properties and the 2D view", async ({ page }) => {
  await open(page);

  const nodes = page.locator(".mc-node");
  const count = await nodes.count();
  expect(count).toBeGreaterThan(5);

  const target = nodes.nth(3);
  const title = (await target.locator(".mc-node__title").innerText()).trim();
  await target.click();
  await expect(page.locator(".mc-props__title")).toHaveText(title);
  await expect(page.locator(".mc-node--selected")).toHaveCount(1);

  await page.locator('.mc-preview2d__channel[title="Show R"]').click();
  await expect(page.locator(".mc-preview2d__channel.is-active")).toHaveText("R");
});

test("library adds nodes and undo removes them", async ({ page }) => {
  await open(page);
  const nodes = page.locator(".mc-node");
  const before = await nodes.count();

  await page.locator(".mc-library__cat", { hasText: "Noises" }).click();
  await page.locator('.mc-lib-card[data-kind="perlin"]').click();
  await expect(nodes).toHaveCount(before + 1);

  await page.keyboard.press("Control+z");
  await expect(nodes).toHaveCount(before);
});

test("new graph dialog creates a material from a template", async ({ page }) => {
  await open(page);
  const graphs = page.locator(".mc-tree__children .mc-tree__row");
  const before = await graphs.count();

  await page.locator(".mc-menubar__item", { hasText: "File" }).click();
  await page.locator(".lg-popup-menu__item", { hasText: "New graph" }).click();
  await expect(page.locator(".mc-modal")).toBeVisible();
  await expect(page.locator(".mc-template")).toHaveCount(12);
  await page.locator('.mc-template[data-template="lava"]').click();
  await page.locator("#mc-newgraph-name").fill("Test_lava");
  await page.locator("#mc-newgraph-create").click();

  await expect(page.locator(".mc-modal")).toHaveCount(0);
  await expect(graphs).toHaveCount(before + 1);
  await expect(page.locator(".mc-node").first()).toBeVisible();
  await expect(page.locator(".mc-props__title")).toBeVisible();
});

test("parameter edits recook the graph", async ({ page }) => {
  await open(page);

  const slider = page.locator(".mc-props__section").nth(1).locator(".mc-prop__range").first();
  await expect(slider).toBeVisible();
  await slider.evaluate((element: HTMLInputElement) => {
    element.value = String(Number(element.min) + (Number(element.max) - Number(element.min)) * 0.7);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  });

  await expect(page.locator(".mc-statusbar")).toContainText("Last compute");
  await expect(page.locator(".mc-preview2d__canvas")).toBeVisible();
});

test("undo restores a parameter edit", async ({ page }) => {
  await open(page);

  const slider = page.locator(".mc-props__section").nth(1).locator(".mc-prop__range").first();
  const before = await slider.inputValue();
  await slider.evaluate((element: HTMLInputElement) => {
    element.value = String(Number(element.min) + 1);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(page.locator(".mc-props__section").nth(1).locator(".mc-prop__range").first()).not.toHaveValue(before);

  await page.keyboard.press("Control+z");
  await expect(page.locator(".mc-props__section").nth(1).locator(".mc-prop__range").first()).toHaveValue(before);
});

test("export maps opens the dialog and downloads a PNG", async ({ page }) => {
  await open(page);

  await page.locator('#mc-toolbar [data-action="export"]').click();
  await expect(page.locator(".mc-modal")).toContainText("Export maps");
  const downloadPromise = page.waitForEvent("download");
  await page.locator(".lg-modal__footer .mc-btn--primary").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/Brick_wall_basecolor\.png$/);
});

test("save package downloads a .mcpack.json", async ({ page }) => {
  await open(page);
  const downloadPromise = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.mcpack\.json$/);
});
