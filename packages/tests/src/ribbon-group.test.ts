import { describe, expect, it, vi } from "vitest";
import { RibbonButton, RibbonGallery, RibbonGroup } from "@gausszhou/litegui-components";

describe("RibbonGroup", () => {
  it("renders a titled group with body and label", () => {
    const group = new RibbonGroup({ title: "Clipboard", className: "wc-group" });

    expect(group.root.classList.contains("lg-ribbon-group")).toBe(true);
    expect(group.root.classList.contains("wc-group")).toBe(true);
    expect(group.root.getAttribute("aria-label")).toBe("Clipboard");
    expect(group.root.querySelector(".lg-ribbon-group__title")?.textContent).toBe("Clipboard");
    expect(group.body.classList.contains("lg-ribbon-group__body")).toBe(true);
  });

  it("adds large / small / tiny buttons with command and popup hooks", () => {
    const onClick = vi.fn();
    const group = new RibbonGroup({ title: "Font" });

    const large = group.addButton({ label: "Paste", icon: "paste", command: "paste", onClick });
    const stack = group.addStack([
      { label: "Cut", command: "cut" },
      { label: "Copy", command: "copy" }
    ]);
    const tiny = group.addButton({ label: "More", size: "tiny", popup: "more-menu" });
    void stack;

    expect(large.root.classList.contains("lg-ribbon-button--large")).toBe(true);
    expect(large.root.dataset.command).toBe("paste");
    expect(large.root.title).toBe("Paste");
    expect(tiny.root.classList.contains("lg-ribbon-button--tiny")).toBe(true);
    expect(tiny.root.dataset.popup).toBe("more-menu");
    expect(group.root.querySelectorAll(".lg-ribbon-group__stack .lg-ribbon-button")).toHaveLength(2);

    large.root.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0][0]).toBe(large);
  });

  it("marks active buttons with is-active and aria-pressed", () => {
    const group = new RibbonGroup({ title: "Text" });
    const bold = group.addButton({ label: "Bold", command: "bold", active: true });

    expect(bold.getActive()).toBe(true);
    expect(bold.root.classList.contains("is-active")).toBe(true);
    expect(bold.root.getAttribute("aria-pressed")).toBe("true");

    bold.setActive(false);
    expect(bold.root.classList.contains("is-active")).toBe(false);
    expect(bold.root.hasAttribute("aria-pressed")).toBe(false);
  });

  it("passes extra attributes through (app-specific action/menu contracts)", () => {
    const group = new RibbonGroup({ title: "Insert" });
    const action = group.addButton({ label: "Table", command: undefined, attrs: { "data-action": "insertTable" } });
    const menu = group.addButton({ label: "Shapes", attrs: { "data-menu": "insertShapes" }, menu: true });

    expect(action.root.getAttribute("data-action")).toBe("insertTable");
    expect(action.root.hasAttribute("data-command")).toBe(false);
    expect(menu.root.getAttribute("data-menu")).toBe("insertShapes");
  });

  it("supports rows, custom content and separators", () => {
    const group = new RibbonGroup({ title: "Paragraph" });
    const input = document.createElement("input");

    group.addRow([{ label: "Left", command: "align-left" }, { label: "Center", command: "align-center" }]);
    group.addRow([{ label: "Bullets", command: "bullets" }]);
    group.addSeparator();
    group.addContent(input, { className: "app-font-size" });

    expect(group.root.querySelectorAll(".lg-ribbon-group__row")).toHaveLength(2);
    expect(group.root.querySelectorAll(".lg-ribbon-group__row .lg-ribbon-button")).toHaveLength(3);
    expect(group.root.querySelector(".lg-ribbon-group__separator")?.getAttribute("role")).toBe("separator");
    expect(input.classList.contains("app-font-size")).toBe(true);
    expect(input.parentElement).toBe(group.body);
  });

  it("renders an icon from the registry or inline svg", () => {
    const group = new RibbonGroup();
    const inline = group.addButton({
      label: "Custom",
      icon: '<svg width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="6"/></svg>'
    });
    const bare = group.addButton({
      label: "Bare",
      icon: '<svg viewBox="0 0 24 24" stroke-width="1.5"><path d="M4 4h16v16H4z"/></svg>'
    });
    const unknown = group.addButton({ label: "Unknown", icon: "definitely-not-registered" });

    // 已有尺寸不覆盖（交给 CSS 的 100% 缩放），只补 --ribbon-icon-size
    const svg = inline.root.querySelector("svg");
    expect(svg?.getAttribute("width")).toBe("20");
    expect(inline.iconElement?.style.getPropertyValue("--ribbon-icon-size")).toBe("26px");

    // 只给 viewBox 的图标补上 width/height，且不能把 stroke-width 改坏
    const bareSvg = bare.root.querySelector("svg");
    expect(bareSvg?.getAttribute("width")).toBe("26");
    expect(bareSvg?.getAttribute("height")).toBe("26");
    expect(bareSvg?.getAttribute("stroke-width")).toBe("1.5");

    expect(unknown.root.querySelector("svg")).toBeNull();
  });

  it("shows a swatch and a caret when asked", () => {
    const group = new RibbonGroup({ title: "Drawing" });
    const button = group.addButton({ label: "Fill", command: "fill", swatch: "#ff8800", menu: true });

    expect(button.root.classList.contains("lg-ribbon-button--with-swatch")).toBe(true);
    expect(button.root.querySelector<HTMLElement>(".lg-ribbon-button__swatch")?.style.getPropertyValue("--ribbon-swatch")).toBe(
      "#ff8800"
    );
    expect(button.root.querySelector(".lg-ribbon-button__caret")).not.toBeNull();
  });

  it("collapses into a title button and expands the same body in a popover", () => {
    const group = new RibbonGroup({ title: "Illustrations" });
    group.addButton({ label: "Chart", command: "insert-chart" });
    document.body.append(group.root);

    group.setCollapsed(true);
    const collapsedButton = group.root.querySelector<HTMLButtonElement>(".lg-ribbon-group__collapsed");
    expect(group.isCollapsed()).toBe(true);
    expect(collapsedButton?.hidden).toBe(false);

    group.toggleCollapsedPopover();
    expect(group.isCollapsed()).toBe(true);
    expect(group.root.classList.contains("lg-ribbon-group--open")).toBe(true);
    expect(collapsedButton?.getAttribute("aria-expanded")).toBe("true");
    // 内容被搬到浮层里，展开后回到组内
    expect(group.body.parentElement).not.toBe(group.root);
    expect(group.body.querySelector(".lg-ribbon-button")).not.toBeNull();

    group.closeCollapsedPopover();
    expect(group.root.classList.contains("lg-ribbon-group--open")).toBe(false);
    expect(collapsedButton?.getAttribute("aria-expanded")).toBe("false");
    expect(group.body.parentElement).toBe(group.root);

    group.setCollapsed(false);
    expect(group.isCollapsed()).toBe(false);
    expect(collapsedButton?.hidden).toBe(true);
    group.root.remove();
  });

  it("emits collapse and more events", () => {
    const onMore = vi.fn();
    const onCollapse = vi.fn();
    const group = new RibbonGroup({ title: "Slides", more: true, onMore });
    group.on("collapse", onCollapse);

    group.root.querySelector<HTMLButtonElement>(".lg-ribbon-group__more")?.click();
    expect(onMore).toHaveBeenCalledWith(group);

    group.setCollapsed(true);
    expect(onCollapse).toHaveBeenCalledTimes(1);
    expect(onCollapse.mock.calls[0][0].collapsed).toBe(true);
  });

  it("builds a gallery with a selectable item grid", () => {
    const onSelect = vi.fn();
    const group = new RibbonGroup({ title: "Design" });
    const gallery = group.addGallery({
      label: "Themes",
      icon: "theme",
      columns: 3,
      items: [
        { id: "light", label: "Light" },
        { id: "dark", label: "Dark", active: true },
        { id: "sepia", label: "Sepia", disabled: true }
      ],
      onSelect
    });

    expect(gallery).toBeInstanceOf(RibbonGallery);
    expect(gallery.root.classList.contains("lg-ribbon-button")).toBe(true);
    expect(gallery.button.root.dataset.command).toBeUndefined();

    document.body.append(group.root);
    gallery.open();
    expect(gallery.isOpen).toBe(true);
    expect(gallery.button.getActive()).toBe(true);

    const grid = gallery.gridElement;
    expect(grid).not.toBeNull();
    expect(grid?.style.getPropertyValue("--ribbon-gallery-columns")).toBe("3");
    expect(grid?.querySelectorAll(".lg-ribbon-gallery__item")).toHaveLength(3);
    expect(grid?.querySelector(".lg-ribbon-gallery__item.is-active")?.getAttribute("aria-selected")).toBe("true");

    grid?.querySelector<HTMLElement>('[data-id="light"]')?.click();
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0].id).toBe("light");
    expect(gallery.isOpen).toBe(false);
    gallery.close();
    group.root.remove();
  });

  it("ignores disabled gallery items and supports render()", () => {
    const onSelect = vi.fn();
    const group = new RibbonGroup({ title: "Insert" });
    const gallery = group.addGallery({
      label: "Table",
      items: [{ id: "2x2", disabled: true }],
      onSelect
    });
    gallery.select("2x2");
    expect(onSelect).not.toHaveBeenCalled();

    const custom = new RibbonGallery({
      label: "SmartArt",
      render: self => {
        const panel = document.createElement("div");
        panel.className = "app-smartart";
        panel.dataset.gallery = String(self === custom);
        return panel;
      }
    });
    document.body.append(custom.root);
    custom.open();
    expect(custom.gridElement).toBeNull();
    expect(custom.panelElement?.querySelector(".app-smartart")?.getAttribute("data-gallery")).toBe("true");
    custom.close();
    custom.root.remove();
    group.root.remove();
  });

  it("keeps buttons disabled when asked", () => {
    const onClick = vi.fn();
    const button = new RibbonButton({ label: "Paste", disabled: true, onClick });

    expect(button.root.disabled).toBe(true);
    button.root.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onClick).not.toHaveBeenCalled();

    button.setDisabled(false);
    button.root.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
