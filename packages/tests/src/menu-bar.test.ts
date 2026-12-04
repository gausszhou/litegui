import { describe, expect, it, vi } from "vitest";
import { MenuBar } from "@gausszhou/litegui-components";

function bar(options: Record<string, unknown> = {}) {
  const onSelect = vi.fn();
  const instance = new MenuBar({
    menus: [
      { id: "file", label: "File", items: [{ label: "New" }, { label: "Open" }] },
      { id: "edit", label: "Edit", items: [{ label: "Undo" }] },
      { id: "view", label: "View", items: [{ label: "Zoom", disabled: true }] },
      { id: "off", label: "Disabled", items: [], disabled: true }
    ],
    onSelect,
    ...options
  });
  document.body.append(instance.root);
  return { instance, onSelect };
}

function item(labels = "File") {
  return document.querySelector<HTMLButtonElement>(`.lg-menu-bar__item[data-menu="${labels}"]`)!;
}

describe("MenuBar", () => {
  it("renders one button per menu with menubar semantics", () => {
    const { instance } = bar();
    expect(instance.root.getAttribute("role")).toBe("menubar");
    expect(instance.root.querySelectorAll(".lg-menu-bar__item")).toHaveLength(4);
    expect(item("file").getAttribute("aria-haspopup")).toBe("menu");
    expect(item("file").getAttribute("aria-expanded")).toBe("false");
    expect(item("off").disabled).toBe(true);
    instance.destroy();
  });

  it("opens lazily built items and marks the title active", () => {
    const build = vi.fn(() => [{ label: "Dynamic" }]);
    const onOpen = vi.fn();
    const { instance } = bar({ menus: [{ id: "tools", label: "Tools", items: build }], onOpen });

    item("file"); // 上一个实例已销毁，重新取
    const tools = document.querySelector<HTMLButtonElement>('[data-menu="tools"]')!;
    tools.click();

    expect(build).toHaveBeenCalledTimes(1);
    expect(instance.isOpen).toBe(true);
    expect(instance.activeId).toBe("tools");
    expect(tools.getAttribute("aria-expanded")).toBe("true");
    expect(tools.classList.contains("is-active")).toBe(true);
    expect(onOpen).toHaveBeenCalledWith("tools", instance);
    expect(document.querySelector(".lg-popup-menu")).not.toBeNull();
    instance.destroy();
  });

  it("toggles closed when clicking the same title twice", () => {
    const { instance } = bar();
    item("file").click();
    expect(instance.isOpen).toBe(true);

    item("file").click();
    expect(instance.isOpen).toBe(false);
    expect(item("file").getAttribute("aria-expanded")).toBe("false");
    instance.destroy();
  });

  it("closes the previous menu before opening another", () => {
    const { instance } = bar();
    item("file").click();
    item("edit").click();

    expect(instance.activeId).toBe("edit");
    expect(document.querySelectorAll(".lg-popup-menu")).toHaveLength(1);
    instance.destroy();
  });

  it("switches menus on hover only while a menu is open", () => {
    vi.useFakeTimers();
    const { instance } = bar();
    const edit = item("edit");

    edit.dispatchEvent(new MouseEvent("pointerenter", { bubbles: true }));
    vi.advanceTimersByTime(200);
    expect(instance.isOpen).toBe(false);

    item("file").click();
    edit.dispatchEvent(new MouseEvent("pointerenter", { bubbles: true }));
    vi.advanceTimersByTime(200);
    expect(instance.activeId).toBe("edit");
    vi.useRealTimers();
    instance.destroy();
  });

  it("forwards selection to the menu bar callback", () => {
    const { instance, onSelect } = bar();
    item("file").click();
    const row = [...document.querySelectorAll(".lg-popup-menu .lg-popup-menu__item")].find(element =>
      element.textContent?.includes("New")
    ) as HTMLElement;
    row.click();

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0].label).toBe("New");
    expect(onSelect.mock.calls[0][1]).toBe("file");
    instance.destroy();
  });

  it("emits close when a menu is dismissed", () => {
    const onClose = vi.fn();
    const { instance } = bar({ onClose });
    const seen: string[] = [];
    instance.on("close", event => seen.push((event as { id: string }).id));

    item("file").click();
    instance.close();

    expect(instance.isOpen).toBe(false);
    expect(onClose).toHaveBeenCalledWith("file", instance);
    expect(seen).toEqual(["file"]);
    instance.destroy();
  });

  it("ignores disabled menus", () => {
    const { instance } = bar();
    item("off").click();
    expect(instance.isOpen).toBe(false);
    instance.destroy();
  });

  it("keeps the app item class while retaining the component class", () => {
    const { instance } = bar({ itemClassName: "app-menu-btn" });
    const button = item("file");
    expect(button.classList.contains("app-menu-btn")).toBe(true);
    expect(button.classList.contains("lg-menu-bar__item")).toBe(true);
    instance.destroy();
  });

  it("rebuilds on setMenus and exposes getButton", () => {
    const { instance } = bar();
    instance.setMenus([{ id: "help", label: "Help", items: [{ label: "About" }] }]);

    expect(instance.root.querySelectorAll(".lg-menu-bar__item")).toHaveLength(1);
    expect(instance.getButton("help")?.textContent).toBe("Help");
    expect(instance.getButton("file")).toBeUndefined();
    instance.destroy();
  });

  it("keeps an app-supplied class name and cleans up on destroy", () => {
    const { instance } = bar({ className: "app-menubar" });
    expect(instance.root.classList.contains("app-menubar")).toBe(true);
    expect(instance.root.classList.contains("lg-menu-bar")).toBe(true);

    item("file").click();
    instance.destroy();
    expect(document.querySelectorAll(".lg-popup-menu")).toHaveLength(0);
    expect(document.body.contains(instance.root)).toBe(false);
  });
});
