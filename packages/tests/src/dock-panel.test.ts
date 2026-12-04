import { describe, expect, it, vi } from "vitest";
import { DockPanel } from "@gausszhou/litegui-components";

function dock(options: Record<string, unknown> = {}) {
  return new DockPanel({
    side: "right",
    tabs: [
      { id: "properties", label: "Properties" },
      { id: "layers", label: "Layers" }
    ],
    ...options
  });
}

function pointer(type: string, init: { x?: number; y?: number } = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: init.x ?? 0, clientY: init.y ?? 0 });
  Object.defineProperty(event, "pointerId", { value: 1 });
  return event;
}

describe("DockPanel", () => {
  it("renders a tabbed header and applies the initial size", () => {
    const panel = dock({ size: 320 });

    expect(panel.root.classList.contains("lg-dock-panel--right")).toBe(true);
    expect(panel.root.style.width).toBe("320px");
    expect(panel.tabsBar.getAttribute("role")).toBe("tablist");
    expect(panel.root.querySelectorAll(".lg-dock-panel__tab")).toHaveLength(2);
    expect(panel.getActiveTab()).toBe("properties");
    expect(panel.root.querySelector('.lg-dock-panel__tab[data-tab="properties"]')?.getAttribute("aria-selected")).toBe(
      "true"
    );
  });

  it("leaves sizing to the parent layout when no size is given", () => {
    const panel = dock({ size: undefined });
    expect(panel.root.style.width).toBe("");
    expect(panel.root.style.height).toBe("");

    panel.setSize(280);
    expect(panel.root.style.width).toBe("280px");

    panel.resetSize();
    expect(panel.root.style.width).toBe("");
  });

  it("uses height instead of width on a bottom dock", () => {
    const panel = dock({ side: "bottom", size: 240 });
    expect(panel.root.classList.contains("lg-dock-panel--bottom")).toBe(true);
    expect(panel.root.style.height).toBe("240px");
    expect(panel.root.style.width).toBe("");
    expect(panel.splitter?.getAttribute("aria-orientation")).toBe("horizontal");
  });

  it("switches tabs, caches content and emits tabchange", () => {
    const renderTab = vi.fn((id: string) => {
      const element = document.createElement("div");
      element.textContent = `content:${id}`;
      return element;
    });
    const onTabChange = vi.fn();
    const panel = dock({ renderTab, onTabChange });
    const seen: string[] = [];
    panel.on("tabchange", event => seen.push((event as { id: string }).id));

    expect(panel.body.textContent).toBe("content:properties");

    panel.setActiveTab("layers");
    expect(panel.getActiveTab()).toBe("layers");
    expect(panel.body.textContent).toBe("content:layers");
    expect(onTabChange).toHaveBeenCalledWith("layers", panel);
    expect(seen).toEqual(["layers"]);
    expect(renderTab).toHaveBeenCalledTimes(2);

    // 回到已渲染过的标签不再调用 renderTab
    panel.setActiveTab("properties");
    expect(panel.body.textContent).toBe("content:properties");
    expect(renderTab).toHaveBeenCalledTimes(2);
  });

  it("sets content manually and keeps it per tab", () => {
    const panel = dock();
    const first = document.createElement("p");
    first.textContent = "props";

    panel.setContent(first);
    expect(panel.body.firstElementChild).toBe(first);

    panel.setTabContent("layers", "<div class='layers'>layers</div>");
    panel.setActiveTab("layers");
    expect(panel.body.querySelector(".layers")).not.toBeNull();

    panel.setActiveTab("properties");
    expect(panel.body.firstElementChild).toBe(first);
  });

  it("passes extra tab attributes and class names through", () => {
    const panel = dock({
      tabs: [{ id: "pages", label: "Pages", className: "app-dock-tab", attrs: { "data-action": "dock-tab" } }]
    });
    const tab = panel.root.querySelector<HTMLElement>('.lg-dock-panel__tab[data-tab="pages"]')!;
    expect(tab.getAttribute("data-action")).toBe("dock-tab");
    expect(tab.classList.contains("app-dock-tab")).toBe(true);
    expect(tab.classList.contains("lg-dock-panel__tab")).toBe(true);
  });

  it("adds tabs and jumps to them", () => {
    const panel = dock();
    panel.addTab({ id: "swatches", label: "Swatches", icon: "grid" }, "<div class='sw'>sw</div>");

    expect(panel.root.querySelectorAll(".lg-dock-panel__tab")).toHaveLength(3);
    expect(panel.getActiveTab()).toBe("swatches");
    expect(panel.body.querySelector(".sw")).not.toBeNull();
  });

  it("resizes by dragging the splitter, with clamping and reset", () => {
    const onResize = vi.fn();
    const panel = dock({ size: 300, minSize: 200, maxSize: 400, onResize });
    const splitter = panel.splitter!;
    splitter.setPointerCapture = () => undefined;

    // 右侧停靠：向左拖（clientX 变小）会变宽
    splitter.dispatchEvent(pointer("pointerdown", { x: 1000, y: 10 }));
    window.dispatchEvent(pointer("pointermove", { x: 940, y: 10 }));
    expect(panel.root.style.width).toBe("360px");
    expect(onResize).toHaveBeenLastCalledWith(360, panel);

    window.dispatchEvent(pointer("pointermove", { x: 700, y: 10 }));
    expect(panel.root.style.width).toBe("400px");

    window.dispatchEvent(pointer("pointerup"));
    window.dispatchEvent(pointer("pointermove", { x: 950, y: 10 }));
    expect(panel.root.style.width).toBe("400px");

    panel.resetSize();
    expect(panel.root.style.width).toBe("300px");

    splitter.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(panel.root.style.width).toBe("300px");
  });

  it("collapses to a thin strip and restores the previous size", () => {
    const onCollapse = vi.fn();
    const panel = dock({ size: 300, collapsedSize: 32, onCollapse });

    panel.setCollapsed(true);
    expect(panel.isCollapsed()).toBe(true);
    expect(panel.root.classList.contains("lg-dock-panel--collapsed")).toBe(true);
    expect(panel.root.style.width).toBe("32px");
    expect(panel.root.querySelector(".lg-dock-panel__collapse")).not.toBeNull();
    expect(onCollapse).toHaveBeenCalledWith(true, panel);

    panel.setCollapsed(false);
    expect(panel.root.classList.contains("lg-dock-panel--collapsed")).toBe(false);
    expect(panel.root.style.width).toBe("300px");
    expect(onCollapse).toHaveBeenLastCalledWith(false, panel);
  });

  it("toggles collapse from the header button", () => {
    const panel = dock({ size: 300 });
    const button = panel.root.querySelector<HTMLButtonElement>(".lg-dock-panel__collapse")!;

    button.click();
    expect(panel.isCollapsed()).toBe(true);
    expect(button.getAttribute("aria-expanded")).toBe("false");

    button.click();
    expect(panel.isCollapsed()).toBe(false);
    expect(button.getAttribute("aria-expanded")).toBe("true");
  });

  it("can hide the splitter and the collapse button", () => {
    const panel = dock({ resizable: false, collapsible: false });
    expect(panel.root.querySelector(".lg-dock-panel__splitter")).toBeNull();
    expect(panel.root.querySelector(".lg-dock-panel__collapse")).toBeNull();
  });

  it("exposes an extra slot for app-specific header content", () => {
    const panel = dock();
    const hint = document.createElement("span");
    hint.className = "app-hint";
    hint.textContent = "Session: Demo";
    panel.extra.append(hint);

    expect(panel.root.querySelector(".lg-dock-panel__header .app-hint")?.textContent).toBe("Session: Demo");
  });

  it("mounts into a parent and cleans up on destroy", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const panel = dock();
    panel.appendTo(host);

    expect(host.firstElementChild).toBe(panel.root);
    panel.destroy();
    expect(host.childElementCount).toBe(0);
    host.remove();
  });
});
