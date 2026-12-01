import { describe, expect, it, vi } from "vitest";
import { PopupMenu, openPopupMenu } from "@gausszhou/litegui-components";

function anchor(): HTMLElement {
  const button = document.createElement("button");
  button.textContent = "menu";
  document.body.appendChild(button);
  return button;
}

function rows(menu: PopupMenu): HTMLElement[] {
  return [...menu.root.querySelectorAll<HTMLElement>(".lg-popup-menu__item")];
}

describe("PopupMenu", () => {
  it("renders items, headers, separators and checked state", () => {
    const menu = new PopupMenu([
      { header: "文件" },
      { label: "新建", icon: "plus", shortcut: "Ctrl+N", action: () => undefined },
      { separator: true },
      { label: "自动保存", checked: true },
      { label: "删除", danger: true, disabled: true }
    ]);

    menu.open(anchor());

    expect(menu.root.getAttribute("role")).toBe("menu");
    expect(rows(menu)).toHaveLength(3);
    expect(menu.root.querySelector(".lg-popup-menu__header")!.textContent).toBe("文件");
    expect(menu.root.querySelector(".lg-popup-menu__separator")).toBeTruthy();

    const save = rows(menu)[0];
    expect(save.textContent).toContain("新建");
    expect(save.textContent).toContain("Ctrl+N");
    expect(save.querySelector(".lg-popup-menu__icon svg")).toBeTruthy();

    const checked = rows(menu)[1];
    expect(checked.getAttribute("role")).toBe("menuitemcheckbox");
    expect(checked.getAttribute("aria-checked")).toBe("true");
    expect(checked.querySelector(".lg-popup-menu__check svg")).toBeTruthy();

    const danger = rows(menu)[2];
    expect(danger.classList.contains("lg-popup-menu__item--danger")).toBe(true);
    expect((danger as HTMLButtonElement).disabled).toBe(true);
    menu.close();
  });

  it("runs the action and closes when an item is clicked", () => {
    const action = vi.fn();
    const menu = new PopupMenu([{ label: "执行", action }]);
    menu.open(anchor());

    rows(menu)[0].click();

    expect(action).toHaveBeenCalledOnce();
    expect(menu.isOpen).toBe(false);
    expect(menu.popover.root.parentElement).toBeNull();
  });

  it("supports keepOpen items", () => {
    const action = vi.fn();
    const menu = new PopupMenu([{ label: "切换", checked: false, keepOpen: true, action }]);
    menu.open(anchor());

    rows(menu)[0].click();
    expect(action).toHaveBeenCalledOnce();
    expect(menu.isOpen).toBe(true);
    menu.close();
  });

  it("navigates with the keyboard and activates on Enter", () => {
    const first = vi.fn();
    const second = vi.fn();
    const menu = new PopupMenu([
      { label: "one", action: first },
      { label: "two", action: second }
    ]);
    menu.open(anchor());

    menu.root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    menu.root.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));

    expect(second).toHaveBeenCalledOnce();
    expect(first).not.toHaveBeenCalled();
    menu.close();
  });

  it("skips disabled items while navigating", () => {
    const enabled = vi.fn();
    const menu = new PopupMenu([
      { label: "disabled", disabled: true },
      { label: "enabled", action: enabled }
    ]);
    menu.open(anchor());

    menu.root.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    menu.root.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));

    expect(enabled).toHaveBeenCalledOnce();
    menu.close();
  });

  it("opens a submenu and selects from it", () => {
    const action = vi.fn();
    const menu = new PopupMenu([
      { label: "导出为", submenu: [{ label: "PNG", action }, { label: "SVG" }] }
    ]);
    menu.open(anchor());

    const parent = rows(menu)[0];
    expect(parent.getAttribute("aria-haspopup")).toBe("menu");
    parent.click();
    expect(parent.getAttribute("aria-expanded")).toBe("true");

    const submenu = document.querySelector<HTMLElement>(".lg-popover--submenu .lg-popup-menu");
    expect(submenu).toBeTruthy();
    const png = submenu!.querySelector<HTMLElement>(".lg-popup-menu__item")!;
    png.click();

    expect(action).toHaveBeenCalledOnce();
    menu.close();
  });

  it("closes all open menus on Escape and outside pointerdown", () => {
    const menu = new PopupMenu([{ label: "item" }]);
    menu.open(anchor());

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(menu.isOpen).toBe(false);

    menu.open(anchor());
    document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    expect(menu.isOpen).toBe(false);
  });

  it("renders an optional hint next to the label", () => {
    const menu = new PopupMenu([{ label: "导出", hint: "PDF" }]);
    menu.open(anchor());
    const hint = menu.root.querySelector(".lg-popup-menu__hint")!;
    expect(hint.textContent).toBe("PDF");
    menu.close();
  });

  it("renders swatches and can place the check at the end", () => {
    const menu = new PopupMenu([
      { label: "红色", swatch: "#ff0000", checked: true, checkPosition: "end" }
    ]);
    menu.open(anchor());
    const row = menu.root.querySelector<HTMLElement>(".lg-popup-menu__item")!;
    const swatch = row.querySelector<HTMLElement>(".lg-popup-menu__swatch")!;
    expect(swatch.style.background).toContain("255, 0, 0");
    const children = [...row.children];
    expect(children.at(-1)!.classList.contains("lg-popup-menu__check")).toBe(true);
    menu.close();
  });

  it("renders a swatch grid block and reports the picked color", () => {
    const picked: string[] = [];
    const menu = new PopupMenu([
      { label: "填充", swatchGrid: { colors: ["#ff0000", "#00ff00", "transparent"], columns: 3, onSelect: c => picked.push(c) } }
    ]);
    menu.open(anchor());

    const cells = menu.root.querySelectorAll<HTMLElement>(".lg-popup-menu__swatch-cell");
    expect(cells).toHaveLength(3);
    expect(cells[2].title).toBe("No fill");

    cells[1].click();
    expect(picked).toEqual(["#00ff00"]);
    expect(menu.isOpen).toBe(false);
  });

  it("re-claims focus after the click that opened it moves focus to the trigger", async () => {
    const trigger = anchor();
    const menu = new PopupMenu([{ label: "一" }, { label: "二" }]);
    menu.open(trigger);
    // 模拟浏览器在 click 默认动作里把焦点还给触发按钮
    trigger.focus();
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(menu.root.contains(document.activeElement)).toBe(true);
    menu.close();
  });

  it("opens submenus on hover when submenuTrigger is hover", async () => {
    const menu = new PopupMenu([{ label: "文件", submenu: [{ label: "新建" }] }], { submenuTrigger: "hover" });
    menu.open(anchor());
    const row = menu.root.querySelector<HTMLElement>(".lg-popup-menu__item")!;
    row.dispatchEvent(new MouseEvent("pointerenter", { bubbles: false }));
    await new Promise(resolve => setTimeout(resolve, 160));
    expect(document.querySelector(".lg-popover--submenu")).not.toBeNull();
    menu.close();
  });

  it("submenus inherit the parent skin class", () => {
    const menu = new PopupMenu([{ label: "文件", submenu: [{ label: "新建" }] }], { className: "app-flyout" });
    menu.open(anchor());
    menu.root.querySelector<HTMLElement>(".lg-popup-menu__item")!.click();
    const submenu = document.querySelector<HTMLElement>(".lg-popover--submenu .lg-popup-menu");
    expect(submenu?.classList.contains("app-flyout")).toBe(true);
    menu.close();
  });

  it("keeps click as the default submenu trigger", () => {
    const menu = new PopupMenu([{ label: "文件", submenu: [{ label: "新建" }] }]);
    menu.open(anchor());
    const row = menu.root.querySelector<HTMLElement>(".lg-popup-menu__item")!;
    row.dispatchEvent(new MouseEvent("pointerenter", { bubbles: false }));
    expect(document.querySelector(".lg-popover--submenu")).toBeNull();
    menu.close();
  });

  it("applies extra attributes to the row for automation hooks", () => {
    const menu = new PopupMenu([{ label: "显示标尺", attrs: { "data-command": "show-rulers" } }]);
    menu.open(anchor());
    expect(menu.root.querySelector('[data-command="show-rulers"]')).toBeTruthy();
    menu.close();
  });

  it("applies the app className to both popover and menu root", () => {
    const menu = new PopupMenu([{ label: "a" }], { className: "app-menu" });
    menu.open(anchor());
    expect(menu.root.classList.contains("app-menu")).toBe(true);
    expect(menu.popover.root.classList.contains("app-menu")).toBe(true);
    expect(menu.popover.root.classList.contains("lg-popup-menu-popover")).toBe(true);
    menu.close();
  });

  it("replaces items and exposes openPopupMenu", () => {
    const menu = new PopupMenu([{ label: "one" }]);
    menu.open(anchor());
    menu.setItems([{ label: "a" }, { label: "b" }]);
    expect(rows(menu)).toHaveLength(2);
    menu.close();

    const created = openPopupMenu([{ label: "quick" }], anchor());
    expect(created.isOpen).toBe(true);
    expect(rows(created)).toHaveLength(1);
    created.close();
  });
});