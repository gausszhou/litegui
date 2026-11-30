import { describe, expect, it, vi } from "vitest";
import { Toolbar } from "@gausszhou/litegui-components";

const ICON = '<svg viewBox="0 0 16 16"><path d="M4 4h8"/></svg>';

describe("Toolbar (1.0 兼容)", () => {
  it("keeps the flat tools API working", () => {
    const toolbar = new Toolbar({
      id: "rail",
      tools: [
        { id: "select", label: "Select", icon: ICON },
        { id: "pen", label: "Pen", icon: ICON, shortcut: "P" }
      ],
      active: "select"
    });

    expect(toolbar.root.id).toBe("rail");
    expect(toolbar.root.className).toContain("lg-toolbar--vertical");
    expect(toolbar.root.querySelectorAll(".lg-toolbar__tool")).toHaveLength(2);
    expect(toolbar.root.querySelectorAll(".lg-toolbar__separator")).toHaveLength(0);
    expect(toolbar.getActive()).toBe("select");

    const pen = toolbar.root.querySelector<HTMLButtonElement>("[data-tool='pen']")!;
    expect(pen.title).toBe("Pen (P)");
    pen.click();
    expect(toolbar.getActive()).toBe("pen");
    expect(pen.classList.contains("lg-toolbar__tool--active")).toBe(true);
  });

  it("emits change when a tool is clicked", () => {
    const toolbar = new Toolbar({ tools: [{ id: "a" }, { id: "b" }] });
    const change = vi.fn();
    toolbar.on("change", change);

    toolbar.root.querySelector<HTMLButtonElement>("[data-tool='b']")!.click();
    expect(change).toHaveBeenCalledWith("b");
  });

  it("setTools / setActive / getTools round-trip", () => {
    const toolbar = new Toolbar();
    toolbar.setTools([{ id: "x" }, { id: "y" }]);
    expect(toolbar.getTools().map(tool => tool.id)).toEqual(["x", "y"]);

    toolbar.setActive("y");
    expect(toolbar.getActive()).toBe("y");

    toolbar.setActive("missing");
    expect(toolbar.getActive()).toBe("y");

    toolbar.setTools([{ id: "z" }]);
    expect(toolbar.getActive()).toBeNull();
  });

  it("renders horizontal orientation and title", () => {
    const toolbar = new Toolbar({ orientation: "horizontal", title: "编辑", tools: [{ id: "a" }] });
    expect(toolbar.root.className).toContain("lg-toolbar--horizontal");
    expect(toolbar.root.querySelector(".lg-toolbar__title")!.textContent).toBe("编辑");
  });
});

describe("Toolbar v2", () => {
  it("renders groups with separators and labels", () => {
    const toolbar = new Toolbar({
      groups: [
        { label: "文件", tools: [{ id: "new" }, { id: "open" }] },
        { label: "视图", tools: [{ id: "zoom" }] }
      ]
    });

    const groups = toolbar.root.querySelectorAll(".lg-toolbar__group");
    expect(groups).toHaveLength(2);
    expect(groups[0].querySelector(".lg-toolbar__group-label")!.textContent).toBe("文件");
    expect(toolbar.root.querySelectorAll(".lg-toolbar__separator")).toHaveLength(1);
    expect(toolbar.getTools().map(tool => tool.id)).toEqual(["new", "open", "zoom"]);
  });

  it("can disable group separators", () => {
    const toolbar = new Toolbar({
      separators: false,
      groups: [{ tools: [{ id: "a" }] }, { tools: [{ id: "b" }] }]
    });
    expect(toolbar.root.querySelectorAll(".lg-toolbar__separator")).toHaveLength(0);
  });

  it("distinguishes button-type tools from toggles", () => {
    const toolbar = new Toolbar({
      tools: [
        { id: "toggle" },
        { id: "action", type: "button" }
      ]
    });
    const actionEvent = vi.fn();
    toolbar.on("action", actionEvent);

    const action = toolbar.root.querySelector<HTMLButtonElement>("[data-tool='action']")!;
    action.click();

    expect(actionEvent).toHaveBeenCalledWith("action");
    expect(action.classList.contains("lg-toolbar__tool--active")).toBe(false);
    expect(toolbar.getActive()).toBeNull();
  });

  it("opens a dropdown menu and forwards selection", () => {
    const zoomIn = vi.fn();
    const toolbar = new Toolbar({
      orientation: "horizontal",
      tools: [
        {
          id: "zoom",
          label: "缩放",
          type: "dropdown",
          menu: [{ label: "放大", action: zoomIn }, { label: "缩小" }]
        }
      ]
    });
    const selected = vi.fn();
    toolbar.on("dropdown-select", selected);

    const button = toolbar.root.querySelector<HTMLButtonElement>("[data-tool='zoom']")!;
    expect(button.classList.contains("lg-toolbar__tool--dropdown")).toBe(true);
    expect(button.querySelector(".lg-toolbar__caret")).toBeTruthy();

    button.click();
    const menu = document.querySelector(".lg-popup-menu")!;
    expect(menu).toBeTruthy();
    menu.querySelector<HTMLElement>(".lg-popup-menu__item")!.click();
    expect(zoomIn).toHaveBeenCalledOnce();
    expect(selected).toHaveBeenCalledWith({ tool: "zoom" });
  });

  it("skips clicks on disabled tools", () => {
    const toolbar = new Toolbar({ tools: [{ id: "a", disabled: true }] });
    const change = vi.fn();
    toolbar.on("change", change);

    const button = toolbar.root.querySelector<HTMLButtonElement>("[data-tool='a']")!;
    expect(button.disabled).toBe(true);
    expect(button.classList.contains("lg-toolbar__tool--disabled")).toBe(true);
    button.click();
    expect(change).not.toHaveBeenCalled();
  });

  it("renders badges and size variants", () => {
    const toolbar = new Toolbar({
      tools: [
        { id: "inbox", badge: "3" },
        { id: "small", size: "small" },
        { id: "large", size: "large" }
      ]
    });

    expect(toolbar.root.querySelector(".lg-toolbar__badge")!.textContent).toBe("3");
    expect(toolbar.root.querySelector("[data-tool='small']")!.className).toContain("lg-toolbar__tool--small");
    expect(toolbar.root.querySelector("[data-tool='large']")!.className).toContain("lg-toolbar__tool--large");
  });

  it("updates a single tool without rebuilding", () => {
    const toolbar = new Toolbar({ tools: [{ id: "save", label: "保存" }, { id: "undo" }] });
    const buttonBefore = toolbar.getToolElement("save");

    toolbar.updateTool("save", { disabled: true, badge: "!" });

    expect(toolbar.getToolElement("save")).toBe(buttonBefore);
    expect(buttonBefore!.disabled).toBe(true);
    expect(buttonBefore!.querySelector(".lg-toolbar__badge")!.textContent).toBe("!");
    expect(toolbar.getTools().find(tool => tool.id === "save")!.disabled).toBe(true);
  });

  it("ignores updateTool for unknown ids", () => {
    const toolbar = new Toolbar({ tools: [{ id: "a" }] });
    expect(toolbar.updateTool("nope", { disabled: true })).toBe(toolbar);
  });

  it("exposes groups and tool elements", () => {
    const toolbar = new Toolbar({ groups: [{ id: "g1", tools: [{ id: "a" }] }] });
    expect(toolbar.getGroups()[0].id).toBe("g1");
    expect(toolbar.getToolElement("a")).toBeInstanceOf(HTMLButtonElement);
    expect(toolbar.getToolElement("nope")).toBeNull();
  });

  it("creates an overflow button when overflow is enabled", () => {
    const toolbar = new Toolbar({
      orientation: "horizontal",
      overflow: true,
      tools: Array.from({ length: 12 }, (_, index) => ({ id: `t${index}`, label: `T${index}`, icon: ICON }))
    });

    expect(toolbar.overflowButton).toBeTruthy();
    expect(toolbar.root.querySelector(".lg-toolbar__overflow")).toBe(toolbar.overflowButton);
    // jsdom 无布局尺寸，溢出按钮保持隐藏，工具全部可见
    expect(toolbar.overflowButton!.hidden).toBe(true);
    expect(toolbar.root.querySelectorAll(".lg-toolbar__tool").length).toBeGreaterThanOrEqual(12);
  });

  it("keeps overflow disabled by default so tool counts stay exact", () => {
    const toolbar = new Toolbar({
      orientation: "horizontal",
      tools: Array.from({ length: 26 }, (_, index) => ({ id: `t${index}` }))
    });
    expect(toolbar.overflowButton).toBeNull();
    expect(toolbar.root.querySelectorAll(".lg-toolbar__tool")).toHaveLength(26);
  });

  it("emits tools-change on setGroups", () => {
    const toolbar = new Toolbar();
    const change = vi.fn();
    toolbar.on("tools-change", change);
    toolbar.setGroups([{ tools: [{ id: "a" }] }]);
    expect(change).toHaveBeenCalledOnce();
  });
});