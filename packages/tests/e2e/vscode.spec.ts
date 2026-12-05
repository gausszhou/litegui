import { expect, test } from "@playwright/test";

const VSCODE_URL = "http://127.0.0.1:5173/";

function collectPageErrors(page: import("@playwright/test").Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

test("vscode boots the VS Code-style shell without errors", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto(VSCODE_URL, { waitUntil: "networkidle" });

  await expect(page).toHaveTitle("LiteGUI - VS Code");
  await expect(page.locator("#activity-menu")).toBeVisible();
  await page.locator("#activity-menu").click();
  await expect(page.locator(".lg-popup-menu-popover.app-flyout .lg-popup-menu__label")).toHaveText([
    "File",
    "Edit",
    "Selection",
    "View",
    "Go",
    "Run",
    "Terminal",
    "Help"
  ]);
  await page.keyboard.press("Escape");
  await expect(page.locator(".lg-toolbar__tool")).toHaveCount(5);
  await expect(page.locator(".app-tree .ltreeitem")).toHaveCount(19);
  await expect(page.locator(".app-titlebar .lg-searchbox__input")).toBeVisible();
  await expect(page.locator("#nav-back")).toBeDisabled();
  await expect(page.locator("#nav-forward")).toBeDisabled();
  await expect(page.locator(".app-titlebar__layout")).toHaveCount(4);

  await expect(page.locator("#editor-tabs .lg-tabs__tab")).toHaveCount(1);
  await expect(page.locator("#editor-tabs .lg-tabs__tab--selected .lg-tabs__tab-title")).toHaveText("main.ts");
  await expect(page.locator("#editor-tabs .lg-tabs__panel[aria-hidden='false'] .monaco-editor .view-lines")).toContainText(
    /new\s+App\(\)/
  );
  await expect(page.locator("#breadcrumb")).toContainText("src");

  const status = page.locator(".lg-status-bar");
  await expect(status).toContainText("master");
  await expect(status).toContainText("Ln 1, Col 1");
  await expect(status).toContainText("UTF-8");
  await expect(status).toContainText("TypeScript");

  const bodyText = await page.locator("body").innerText();
  expect(bodyText).not.toMatch(/[\u4e00-\u9fff]/);
  await expect(page.locator("a")).toHaveCount(0);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test("Explorer opens files in tabs and tabs can be closed", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto(VSCODE_URL, { waitUntil: "networkidle" });

  await page.locator(".app-tree .ltreeitem[data-item_id='README.md']").click();
  await expect(page.locator("#editor-tabs .lg-tabs__tab")).toHaveCount(2);
  await expect(page.locator("#editor-tabs .lg-tabs__tab--selected .lg-tabs__tab-title")).toHaveText("README.md");
  await expect(page.locator("#editor-tabs .lg-tabs__panel[aria-hidden='false'] .monaco-editor .view-lines")).toContainText(
    /VS\s*Code-style\s*code\s*editor\s*built\s*with\s*LiteGUI\s*components/
  );
  await expect(page.locator("#breadcrumb")).toContainText("README.md");

  await page.locator("#editor-tabs .lg-tabs__tab--selected .app-tab-close").click();
  await expect(page.locator("#editor-tabs .lg-tabs__tab")).toHaveCount(1);
  await expect(page.locator("#editor-tabs .lg-tabs__tab--selected .lg-tabs__tab-title")).toHaveText("main.ts");

  expect(errors).toEqual([]);
});

test("the editor accepts typing and tracks the cursor in the status bar", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto(VSCODE_URL, { waitUntil: "networkidle" });

  const editor = page.locator("#editor-tabs .lg-tabs__panel[aria-hidden='false'] .monaco-editor");
  await editor.click();
  await page.keyboard.press("Control+Home");
  await page.keyboard.type("const value = 42;");
  await page.keyboard.press("Enter");
  await page.keyboard.type("console.log(value);");

  await expect(page.locator(".lg-status-bar")).toContainText("Ln 2");
  await expect(page.locator(".app-status__branch-name")).toHaveText("master*");
  await expect(page.locator("#editor-tabs .lg-tabs__tab--selected .lg-tabs__tab-title")).toContainText("●");

  await page.keyboard.press("Control+S");
  await expect(page.locator(".app-toast")).toContainText("Saved main.ts");
  await expect(page.locator(".app-status__branch-name")).toHaveText("master");
  expect(errors).toEqual([]);
});

test("activity menu opens the File submenu", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto(VSCODE_URL, { waitUntil: "networkidle" });

  await page.locator("#activity-menu").click();
  const root = page.locator(".lg-popup-menu-popover.app-flyout");
  await expect(root).toBeVisible();
  await expect(root.locator(".lg-popup-menu__item").first()).toBeFocused();
  await expect(root.locator(".lg-popup-menu__label")).toHaveText([
    "File",
    "Edit",
    "Selection",
    "View",
    "Go",
    "Run",
    "Terminal",
    "Help"
  ]);

  const menuBox = await root.boundingBox();
  const headerBox = await page.locator(".app-sidebar .lg-panel__header").boundingBox();
  expect(menuBox && headerBox).toBeTruthy();
  expect(Math.abs((menuBox?.y ?? 0) - (headerBox?.y ?? 0))).toBeLessThanOrEqual(1);

  await root.locator(".lg-popup-menu__item", { hasText: "File" }).hover();
  const submenu = page.locator(".lg-popover--submenu .lg-popup-menu");
  await expect(submenu).toBeVisible();
  await expect(submenu.locator(".lg-popup-menu__label")).toHaveText([
    "New Text File",
    "New File…",
    "Open File…",
    "Save",
    "Close Editor"
  ]);

  await page.keyboard.press("Escape");
  await expect(root).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Ctrl+Shift+P opens and filters the command palette", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto(VSCODE_URL, { waitUntil: "networkidle" });

  await page.keyboard.press("Control+Shift+P");
  const palette = page.locator("#command-palette");
  await expect(palette).toBeVisible();
  await expect(page.locator("#command-input")).toBeFocused();
  await expect(page.locator(".app-command-item")).toHaveCount(13);

  await page.locator("#command-input").fill("theme");
  await expect(page.locator(".app-command-item")).toHaveCount(1);
  await expect(page.locator(".app-command-item")).toContainText("View: Toggle Theme");

  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();
  expect(errors).toEqual([]);
});

test("title bar search filters the Explorer tree", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto(VSCODE_URL, { waitUntil: "networkidle" });

  const search = page.locator(".app-titlebar .lg-searchbox__input");
  await search.fill("Button");

  await expect(page.locator(".app-tree .ltreeitem[data-item_id='src/components/Button.ts']")).toBeVisible();
  await expect(page.locator(".app-tree .ltreeitem[data-item_id='src/main.ts']")).toHaveCount(0);
  await expect(page.locator(".app-sidebar .lg-panel__title")).toContainText(/results/i);

  await search.fill("");
  await expect(page.locator(".app-tree .ltreeitem[data-item_id='src/main.ts']")).toBeVisible();
  expect(errors).toEqual([]);
});

test("right-clicking a file in the Explorer opens the context menu", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto(VSCODE_URL, { waitUntil: "networkidle" });

  await page.locator(".app-tree .ltreeitem[data-item_id='package.json']").click({ button: "right" });
  const menu = page.locator(".lg-context-menu");
  await expect(menu).toBeVisible();
  await expect(menu.locator(".lg-context-menu__item:not(.lg-context-menu__item--separator)")).toHaveText([
    "Open",
    "Copy Path",
    "Delete"
  ]);

  await menu.locator(".lg-context-menu__item", { hasText: "Open" }).click();
  await expect(page.locator("#editor-tabs .lg-tabs__tab--selected .lg-tabs__tab-title")).toHaveText("package.json");
  expect(errors).toEqual([]);
});

test("the bottom-left Manage menu mirrors the VS Code manage flyout", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto(VSCODE_URL, { waitUntil: "networkidle" });

  await expect(page.locator("#manage-button")).toBeVisible();
  await page.locator("#manage-button").click();

  const menu = page.locator(".lg-popup-menu-popover.app-flyout");
  await expect(menu).toBeVisible();
  await expect(menu.locator(".lg-popup-menu__label")).toHaveText([
    "Command Palette…",
    "Profile (Default)",
    "Settings",
    "Extensions",
    "Keyboard Shortcuts",
    "Snippets",
    "Tasks",
    "Themes",
    "Layout Density",
    "Backup and Sync Settings…",
    "Check for Updates…"
  ]);
  await expect(menu.locator(".lg-popup-menu__shortcut")).toHaveText([
    "Ctrl+Shift+P",
    "Ctrl+,",
    "Ctrl+Shift+X",
    "Ctrl+K Ctrl+S"
  ]);
  await expect(menu.locator(".lg-popup-menu__submenu-arrow")).toHaveCount(3);

  await menu.locator(".lg-popup-menu__item", { hasText: "Themes" }).hover();
  const submenu = page.locator(".lg-popover--submenu .lg-popup-menu");
  await expect(submenu).toBeVisible();
  await expect(submenu.locator(".lg-popup-menu__label")).toHaveText(["Dark Modern", "Light Modern", "Browse Themes…"]);
  await expect(submenu.locator(".lg-popup-menu__item--checked")).toContainText("Dark Modern");

  await submenu.locator(".lg-popup-menu__item", { hasText: "Light Modern" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-lg-theme", "light");
  await expect(page.locator(".lg-popup-menu-popover.app-flyout")).toHaveCount(0);

  await page.locator("#manage-button").click();
  await page.locator(".lg-popup-menu__item", { hasText: "Layout Density" }).hover();
  await page
    .locator(".lg-popover--submenu .lg-popup-menu .lg-popup-menu__item", { hasText: "Compact" })
    .click();
  await expect(page.locator("#app-shell")).toHaveClass(/density-compact/);
  await expect(page.locator(".lg-popup-menu-popover.app-flyout")).toHaveCount(0);

  await page.locator("#manage-button").click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".lg-popup-menu-popover.app-flyout")).toHaveCount(0);

  await page.locator("#account-button").click();
  await expect(page.locator(".lg-popup-menu__item", { hasText: "You are not signed in" })).toBeVisible();
  await page.keyboard.press("Escape");

  // 键盘导航：先让指针落在首项（菜单会开在触发按钮上方，避免依赖鼠标残留位置）
  await page.locator("#manage-button").click();
  const firstItem = page.locator(".lg-popup-menu-popover.app-flyout .lg-popup-menu__item").first();
  await firstItem.hover();
  await expect(firstItem).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menu.locator(".lg-popup-menu__item").nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page.locator("#command-palette")).toBeVisible();
  expect(errors).toEqual([]);
});

test("title bar history and layout controls work", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto(VSCODE_URL, { waitUntil: "networkidle" });

  await page.locator(".app-tree .ltreeitem[data-item_id='package.json']").click();
  await expect(page.locator("#editor-tabs .lg-tabs__tab--selected .lg-tabs__tab-title")).toHaveText("package.json");
  await expect(page.locator("#nav-back")).toBeEnabled();

  await page.locator("#nav-back").click();
  await expect(page.locator("#editor-tabs .lg-tabs__tab--selected .lg-tabs__tab-title")).toHaveText("main.ts");
  await expect(page.locator("#nav-forward")).toBeEnabled();

  await page.locator("#nav-forward").click();
  await expect(page.locator("#editor-tabs .lg-tabs__tab--selected .lg-tabs__tab-title")).toHaveText("package.json");

  const sidebarIcon = await page.locator("#layout-sidebar").innerHTML();
  await page.locator("#layout-sidebar").click();
  await expect(page.locator("#app-shell")).toHaveClass(/sidebar-hidden/);
  expect(await page.locator("#layout-sidebar").innerHTML()).not.toBe(sidebarIcon);
  expect(await page.locator("#layout-sidebar").getAttribute("title")).toContain("Show");
  await page.locator("#layout-sidebar").click();
  await expect(page.locator("#app-shell")).not.toHaveClass(/sidebar-hidden/);
  expect(await page.locator("#layout-sidebar").innerHTML()).toBe(sidebarIcon);

  const panelIcon = await page.locator("#layout-panel").innerHTML();
  await page.locator("#layout-panel").click();
  await expect(page.locator("#terminal-drawer")).toBeVisible();
  expect(await page.locator("#layout-panel").innerHTML()).not.toBe(panelIcon);
  await page.locator("#layout-panel").click();
  await expect(page.locator("#terminal-drawer")).toBeHidden();
  expect(await page.locator("#layout-panel").innerHTML()).toBe(panelIcon);

  const activityIcon = await page.locator("#layout-activity").innerHTML();
  await page.locator("#layout-activity").click();
  await expect(page.locator("#app-shell")).toHaveClass(/activity-hidden/);
  expect(await page.locator("#layout-activity").innerHTML()).not.toBe(activityIcon);
  await page.locator("#layout-activity").click();
  await expect(page.locator("#app-shell")).not.toHaveClass(/activity-hidden/);
  expect(await page.locator("#layout-activity").innerHTML()).toBe(activityIcon);

  await page.locator("#titlebar-account").click();
  await expect(page.locator(".lg-popup-menu__item", { hasText: "You are not signed in" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".lg-popup-menu-popover.app-flyout")).toHaveCount(0);

  expect(errors).toEqual([]);
});

test("status bar language and layout menus work", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto(VSCODE_URL, { waitUntil: "networkidle" });

  await page.locator(".app-status [data-layout-open]").click();
  await expect(page.locator("#customize-layout")).toBeVisible();
  await expect(page.locator(".app-customize__title")).toHaveText("Customize Layout");
  await page.locator('[data-layout-action="density-compact"]').click();
  await expect(page.locator("#app-shell")).toHaveClass(/density-compact/);
  await page.locator("[data-customize-close]").click();
  await expect(page.locator("#customize-layout")).toBeHidden();

  await page.locator("#status-language").click();
  await expect(page.locator(".lg-popup-menu__item", { hasText: "JSON" })).toBeVisible();
  await page.locator(".lg-popup-menu__item", { hasText: "JSON" }).click();
  await expect(page.locator("#status-language")).toContainText("JSON");

  expect(errors).toEqual([]);
});

test("explorer mirrors VS Code file tree chrome", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto(VSCODE_URL, { waitUntil: "networkidle" });

  await expect(page.locator(".app-sidebar .lg-panel__title")).toHaveText("Folders");
  await expect(page.locator(".app-tree-action")).toHaveCount(4);
  await expect(
    page.locator(".app-tree .ltreeitem[data-item_id='package.json']").locator(".app-file-icon--npm")
  ).toBeVisible();
  await expect(page.locator(".app-git-badge--R")).toHaveCount(2);
  await expect(page.locator(".app-folder-icon").first()).toBeVisible();
  await expect(page.locator(".app-timeline__header")).toContainText("Timeline");

  await page.locator(".app-sidebar__menu").click();
  await expect(page.locator(".lg-popup-menu__item", { hasText: "Collapse Folders in Explorer" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.locator(".app-timeline__header").click();
  await expect(page.locator(".app-timeline__body")).toBeVisible();
  await expect(page.locator(".app-timeline__item")).toHaveCount(3);

  const srcRow = page.locator('[data-item_id="dir:src"]');
  await srcRow.click();
  await expect(page.locator('[data-item_id="dir:src/components"]')).toBeHidden();
  await srcRow.click();
  await expect(page.locator('[data-item_id="dir:src/components"]')).toBeVisible();

  await page.locator('.app-tree-action[data-tree-action="new-file"]').click();
  await expect(page.locator("#editor-tabs .lg-tabs__tab--selected .lg-tabs__tab-title")).toContainText("untitled-1.ts");
  await expect(page.locator(".app-tree .ltreeitem")).toHaveCount(20);

  await page.locator('.app-tree-action[data-tree-action="collapse-all"]').click();
  expect(await page.locator(".app-tree .ltreeitem.hidden").count()).toBeGreaterThan(0);

  expect(errors).toEqual([]);
});

test("customize layout opens from the first titlebar button and controls the shell", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto(VSCODE_URL, { waitUntil: "networkidle" });

  await expect(page.locator(".app-titlebar__layout").first()).toHaveAttribute("id", "layout-customize");
  await page.locator("#layout-customize").click();
  await expect(page.locator("#customize-layout")).toBeVisible();
  await expect(page.locator(".app-customize__title")).toHaveText("Customize Layout");
  const panelBox = await page.locator("#customize-layout").boundingBox();
  const searchBox = await page.locator(".app-command-center").boundingBox();
  expect(panelBox?.width).toBeCloseTo(searchBox?.width ?? 0, 0);
  expect(Math.abs((panelBox?.x ?? 0) - (searchBox?.x ?? 0))).toBeLessThanOrEqual(1);
  const rowBox = await page.locator(".app-customize__row").first().boundingBox();
  expect(rowBox?.height).toBe(27);
  await expect(page.locator('[data-layout-action="toggle-menu"]')).toHaveAttribute("aria-checked", "true");

  await page.locator('[data-layout-action="toggle-activity"]').click();
  await expect(page.locator("#app-shell")).toHaveClass(/activity-hidden/);
  await page.locator('[data-layout-action="toggle-activity"]').click();
  await expect(page.locator("#app-shell")).not.toHaveClass(/activity-hidden/);

  await page.locator('[data-layout-action="sidebar-right"]').click();
  await expect(page.locator("#app-shell")).toHaveClass(/sidebar-right/);
  await page.locator('[data-layout-action="quick-center"]').click();
  await expect(page.locator("#app-shell")).toHaveClass(/quick-input-center/);

  await page.keyboard.press("Escape");
  await expect(page.locator("#customize-layout")).toBeHidden();

  await page.locator("#layout-customize").click();
  await page.locator("[data-customize-reset]").click();
  await expect(page.locator("#app-shell")).not.toHaveClass(/sidebar-right/);
  await expect(page.locator("#app-shell")).not.toHaveClass(/quick-input-center/);
  await page.locator("[data-customize-close]").click();
  await expect(page.locator("#customize-layout")).toBeHidden();

  expect(errors).toEqual([]);
});
