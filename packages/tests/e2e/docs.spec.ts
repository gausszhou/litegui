import { expect, test } from "@playwright/test";

const DOCS_URL = process.env.LITEGUI_DOCS_URL ?? "http://127.0.0.1:5178/litegui/docs/";

const COMPONENT_PAGES = [
  "container",
  "area",
  "box",
  "panel",
  "split",
  "tabs",
  "dialog",
  "menu",
  "context-menu",
  "button",
  "checkbox",
  "slider",
  "searchbox",
  "dragger",
  "line-editor",
  "list",
  "complex-list",
  "table",
  "console",
  "popover",
  "popup-menu",
  "modal",
  "toast",
  "number-field",
  "slider-row",
  "icons",
  "property-panel",
  "color-picker",
  "toolbar",
  "outliner",
  "viewport",
  "canvas-viewport",
  "node-graph",
  "media-grid",
  "thumbnail-strip",
  "curve-editor",
  "ribbon-group",
  "dock-panel",
  "menu-bar",
  "command-palette",
  "track-timeline",
  "ruler",
  "scope-view",
  "tree"
];

test("every component page renders a live demo", async ({ page }) => {
  // 43 个页面串行加载，默认 60s 会随页面增加而超时
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));

  for (const slug of COMPONENT_PAGES) {
    await page.goto(`${DOCS_URL}components/${slug}`);
    await expect(page.locator(".lg-demo").first(), slug).toBeVisible();
    // demo 是懒加载 + 客户端挂载：等“加载中”消失后再断言，避免 hydration 时序抖动
    await expect(page.locator(".lg-demo-loading"), slug).toHaveCount(0, { timeout: 15_000 });
    await expect(page.locator(".lg-demo-error"), slug).toHaveCount(0);
    await expect.poll(async () => page.locator(".lg-demo > *").count(), { message: slug }).toBeGreaterThan(0);
  }

  expect(errors).toEqual([]);
});

test("component pages follow the basic usage / per-feature / API structure", async ({ page }) => {
  // 每个页面都走一次完整导航 + networkidle，页面多了以后 60s 不够
  test.setTimeout(180_000);
  for (const slug of COMPONENT_PAGES) {
    await page.goto(`${DOCS_URL}components/${slug}`, { waitUntil: "networkidle" });
    // 每个页面至少「基础用法 + 一个特性示例」
    const blocks = await page.locator(".lg-demo-block").count();
    expect(blocks, slug).toBeGreaterThanOrEqual(2);
    // 每个示例都带可展开源码（源码与 demo 并行懒加载，用 poll 等两者都就绪）
    await expect
      .poll(async () => page.locator(".lg-demo-code").count(), { message: slug, timeout: 15_000 })
      .toBe(blocks);
    // 最后有 API 分节
    await expect(page.locator("h2", { hasText: "API" }).first(), slug).toBeVisible();
  }
});

test("component gallery lists all entry pages", async ({ page }) => {
  await page.goto(`${DOCS_URL}components`);
  await expect(page.locator(".component-card")).toHaveCount(COMPONENT_PAGES.length);
});

test("complex-list demo shows item titles and selects on click", async ({ page }) => {
  await page.goto(`${DOCS_URL}components/complex-list`);
  await expect(page.locator(".lg-demo-loading")).toHaveCount(0, { timeout: 15_000 });

  const titles = page.locator(".lg-demo .lg-complex-list__item-title");
  await expect(titles).toHaveText(["背景", "角色", "特效"]);
  await expect(page.locator(".lg-demo .lg-complex-list__tick")).toHaveCount(3);

  await page.locator(".lg-demo .lg-complex-list > span").nth(1).click();
  await expect(page.locator(".lg-demo .doc-demo-hint")).toContainText("角色");
  await expect(page.locator(".lg-demo .lg-complex-list > span.lg-is-selected")).toHaveCount(1);
});

test("dragger demo commits typed values on Enter", async ({ page }) => {
  await page.goto(`${DOCS_URL}components/dragger`);
  await expect(page.locator(".lg-demo-loading")).toHaveCount(0, { timeout: 15_000 });

  const input = page.locator(".lg-demo input").first();
  await input.fill("3.5");
  await input.press("Enter");
  await expect(page.locator(".lg-demo .doc-demo-hint")).toContainText("3.5");
});

test("menu demo opens a submenu aligned with its parent item", async ({ page }) => {
  await page.goto(`${DOCS_URL}components/menu`);
  await page.locator(".lg-demo .lg-menu__item", { hasText: "文件" }).click();

  const parent = page.locator(".lg-demo .lg-menu__panel-item", { hasText: "使用配置文件新建窗口" });
  await parent.click();

  const submenu = page.locator(".lg-demo .lg-menu__panel").nth(1);
  await expect(submenu).toBeVisible();

  const parentBox = await parent.boundingBox();
  const submenuBox = await submenu.boundingBox();
  expect(parentBox && submenuBox).toBeTruthy();
  expect(Math.abs(submenuBox!.y - parentBox!.y)).toBeLessThanOrEqual(6);
  expect(submenuBox!.x).toBeGreaterThanOrEqual(parentBox!.x + parentBox!.width - 6);
});

test("dialog demo stays inside its demo container", async ({ page }) => {
  await page.goto(`${DOCS_URL}components/dialog`);

  const container = page.locator(".lg-demo").first();
  const dialog = container.locator(".lg-dialog");
  await expect(dialog).toBeVisible();

  const containerBox = await container.boundingBox();
  const dialogBox = await dialog.boundingBox();
  expect(containerBox && dialogBox).toBeTruthy();
  expect(dialogBox!.x).toBeGreaterThanOrEqual(containerBox!.x);
  expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(containerBox!.x + containerBox!.width + 1);

  // 右上角的关闭按钮要跟标题栏垂直居中（曾经被 style.scss 的 margin-top:2px 顶低 2px）
  const geometry = await dialog.evaluate(element => {
    const header = element.querySelector<HTMLElement>(".lg-dialog__header");
    const button = element.querySelector<HTMLElement>(".lg-dialog__buttons button");
    if (!header || !button) return null;
    const headerBox = header.getBoundingClientRect();
    const buttonBox = button.getBoundingClientRect();
    return {
      headerCenter: headerBox.top + headerBox.height / 2,
      buttonCenter: buttonBox.top + buttonBox.height / 2
    };
  });
  expect(geometry).toBeTruthy();
  expect(Math.abs(geometry!.buttonCenter - geometry!.headerCenter)).toBeLessThanOrEqual(1);
});

test("web components page upgrades elements and keeps light DOM slots", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));

  await page.goto(`${DOCS_URL}web-components`);

  const buttons = page.locator(".wc-demo lg-button");
  await expect(buttons).toHaveCount(3);
  await expect.poll(async () => buttons.first().evaluate(element => Boolean(element.shadowRoot))).toBe(true);

  await expect(page.locator(".wc-demo lg-panel .lg-panel__title")).toHaveText("属性");
  await expect(page.locator(".wc-demo lg-dialog .lg-dialog")).toBeVisible();
  await expect(page.locator(".wc-demo lg-menu .lg-menu__item")).toHaveCount(1);
  await page.locator(".wc-demo lg-menu .lg-menu__item").click();
  await expect(page.locator(".wc-demo lg-menu .lg-menu__panel")).toBeVisible();

  const theme = await page.locator("html").getAttribute("data-lg-theme");
  const isDark = await page.locator("html").evaluate(element => element.classList.contains("dark"));
  expect(theme).toBe(isDark ? "dark" : "light");
  expect(errors).toEqual([]);
});

test("vue bindings page mounts wrappers and v-model works", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));

  await page.goto(`${DOCS_URL}vue`);

  const checkbox = page.locator(".lg-demo .lg-checkbox").first();
  await expect(checkbox).toHaveAttribute("aria-checked", "true");
  await checkbox.click();
  await expect(checkbox).toHaveAttribute("aria-checked", "false");

  await page.locator(".lg-demo button", { hasText: "打开对话框" }).click();
  await expect(page.locator(".lg-demo .lg-dialog")).toBeVisible();

  await page.locator(".lg-menu-demo .lg-menu__item").click();
  await expect(page.locator(".lg-menu-demo .lg-menu__panel")).toBeVisible();

  await expect(page.locator(".lg-vue-table table.lg-table")).toBeVisible();
  await expect(page.locator(".lg-vue-list .lg-list__item.lg-is-selected")).toContainText("Alpha");
  await expect(page.locator(".lg-vue-split .lg-split__section")).toHaveCount(2);
  await expect(page.locator(".lg-vue-searchbox input")).toBeVisible();
  await expect(page.locator(".lg-vue-tabs .lg-tabs__tab")).toHaveCount(2);
  await expect(page.locator(".lg-vue-dragger input")).toBeVisible();
  await expect(page.locator(".lg-vue-console .lg-console")).toBeVisible();

  expect(errors).toEqual([]);
});
