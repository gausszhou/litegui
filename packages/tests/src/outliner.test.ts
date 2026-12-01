import { describe, expect, it, vi } from "vitest";
import { Outliner, type OutlinerNode } from "@gausszhou/litegui-components";

function nodes(): OutlinerNode[] {
  return [
    { id: "bg", label: "背景", icon: "layers", toggles: { visible: true, locked: false } },
    {
      id: "hero",
      label: "角色",
      icon: "layers",
      toggles: { visible: true },
      children: [
        { id: "body", label: "身体", toggles: { visible: true } },
        { id: "head", label: "头部", toggles: { visible: false }, badge: "3" }
      ]
    },
    { id: "fx", label: "特效", disabled: true }
  ];
}

function rows(outliner: Outliner): HTMLElement[] {
  return [...outliner.body.querySelectorAll<HTMLElement>(".lg-outliner__row")];
}

describe("Outliner", () => {
  it("renders a nested tree with depth indentation", () => {
    const outliner = new Outliner({ nodes: nodes() });

    const all = rows(outliner);
    expect(all.map(row => row.dataset.id)).toEqual(["bg", "hero", "body", "head", "fx"]);
    expect(all[2].style.getPropertyValue("--lg-outliner-depth")).toBe("1");
    expect(outliner.body.getAttribute("role")).toBe("tree");
    expect(all[1].getAttribute("aria-level")).toBe("1");
  });

  it("collapses and expands children", () => {
    const outliner = new Outliner({ nodes: nodes() });
    const onExpand = vi.fn();
    outliner.options.onExpand = onExpand;

    outliner.body.querySelector<HTMLButtonElement>("[data-id='hero'] .lg-outliner__twisty")!.click();

    expect(rows(outliner).map(row => row.dataset.id)).toEqual(["bg", "hero", "fx"]);
    expect(onExpand).toHaveBeenCalledWith(expect.objectContaining({ id: "hero" }), false);

    outliner.setExpanded("hero", true);
    expect(rows(outliner)).toHaveLength(5);
  });

  it("selects rows and emits selection", () => {
    const onSelect = vi.fn();
    const outliner = new Outliner({ nodes: nodes(), onSelect });

    rows(outliner)[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(outliner.getSelected()).toEqual(["bg"]);
    expect(onSelect).toHaveBeenCalledWith(["bg"], expect.objectContaining({ id: "bg" }));
    expect(rows(outliner)[0].classList.contains("lg-outliner__row--selected")).toBe(true);
    expect(rows(outliner)[0].getAttribute("aria-selected")).toBe("true");
  });

  it("supports multi-select with ctrl/meta", () => {
    const outliner = new Outliner({ nodes: nodes(), selection: "multiple" });

    rows(outliner)[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    rows(outliner)[1].dispatchEvent(new MouseEvent("click", { bubbles: true, metaKey: true }));
    expect(outliner.getSelected()).toEqual(["bg", "hero"]);

    rows(outliner)[0].dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
    expect(outliner.getSelected()).toEqual(["hero"]);
  });

  it("respects selection: none by activating instead", () => {
    const onActivate = vi.fn();
    const outliner = new Outliner({ nodes: nodes(), selection: "none", onActivate });

    rows(outliner)[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(outliner.getSelected()).toEqual([]);
    expect(onActivate).toHaveBeenCalledWith(expect.objectContaining({ id: "bg" }));
  });

  it("toggles visibility through the row switch", () => {
    const onToggle = vi.fn();
    const outliner = new Outliner({ nodes: nodes(), onToggle });

    const toggle = outliner.body.querySelector<HTMLButtonElement>("[data-id='bg'] [data-toggle='visible']")!;
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    toggle.click();

    expect(onToggle).toHaveBeenCalledWith(expect.objectContaining({ id: "bg" }), "visible", false);
    const after = outliner.body.querySelector<HTMLButtonElement>("[data-id='bg'] [data-toggle='visible']")!;
    expect(after.getAttribute("aria-pressed")).toBe("false");
    expect(after.classList.contains("lg-outliner__toggle--off")).toBe(true);
  });

  it("does not select when clicking a toggle", () => {
    const onSelect = vi.fn();
    const outliner = new Outliner({ nodes: nodes(), onSelect });

    outliner.body.querySelector<HTMLButtonElement>("[data-id='bg'] [data-toggle='visible']")!.click();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("renames on double click and commits with Enter", () => {
    const onRename = vi.fn();
    const outliner = new Outliner({ nodes: nodes(), onRename });

    rows(outliner)[0].dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    const input = outliner.body.querySelector<HTMLInputElement>(".lg-outliner__rename")!;
    expect(input.value).toBe("背景");

    input.value = "底图";
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));

    expect(onRename).toHaveBeenCalledWith(expect.objectContaining({ id: "bg" }), "底图");
    expect(outliner.findNode("bg")!.label).toBe("底图");
    expect(outliner.body.querySelector(".lg-outliner__rename")).toBeNull();
  });

  it("cancels rename on Escape", () => {
    const onRename = vi.fn();
    const outliner = new Outliner({ nodes: nodes(), onRename });

    rows(outliner)[0].dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    const input = outliner.body.querySelector<HTMLInputElement>(".lg-outliner__rename")!;
    input.value = "丢弃";
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    expect(onRename).not.toHaveBeenCalled();
    expect(outliner.findNode("bg")!.label).toBe("背景");
  });

  it("disables renaming when renamable is false", () => {
    const outliner = new Outliner({ nodes: nodes(), renamable: false });
    rows(outliner)[0].dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(outliner.body.querySelector(".lg-outliner__rename")).toBeNull();
  });

  it("filters while keeping ancestors of matches", () => {
    const outliner = new Outliner({ nodes: nodes(), showFilter: true });

    outliner.filter("头部");
    expect(rows(outliner).map(row => row.dataset.id)).toEqual(["hero", "head"]);

    outliner.filter("");
    expect(rows(outliner)).toHaveLength(5);
  });

  it("shows an empty state", () => {
    const outliner = new Outliner({ nodes: [], emptyText: "没有图层" });
    expect(outliner.body.querySelector(".lg-outliner__empty")!.textContent).toBe("没有图层");
  });

  it("opens the context menu and selects the row", () => {
    const onContextMenu = vi.fn();
    const outliner = new Outliner({ nodes: nodes(), onContextMenu });

    rows(outliner)[1].dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));

    expect(onContextMenu).toHaveBeenCalledOnce();
    expect(onContextMenu.mock.calls[0][0].node.id).toBe("hero");
    expect(outliner.getSelected()).toEqual(["hero"]);
  });

  it("navigates with keyboard arrows and toggles with space", () => {
    const outliner = new Outliner({ nodes: nodes() });
    document.body.appendChild(outliner.root);

    rows(outliner)[0].focus();
    const down = new MouseEvent("pointerdown", { bubbles: true, button: 0 });
    rows(outliner)[0].dispatchEvent(down);
    expect(outliner.body.dataset.focused).toBe("bg");

    outliner.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(outliner.getSelected()).toEqual(["hero"]);

    outliner.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(outliner.findNode("hero")!.expanded).toBe(false);

    outliner.body.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    expect(outliner.findNode("hero")!.toggles!.visible).toBe(false);
  });

  it("updates a single node and refreshNode repaints in place", () => {
    const outliner = new Outliner({ nodes: nodes() });
    const rowBefore = rows(outliner)[0];

    outliner.updateNode("bg", { label: "底图", badge: "9" });
    expect(rows(outliner)[0].querySelector(".lg-outliner__label")!.textContent).toBe("底图");
    expect(rows(outliner)[0].querySelector(".lg-outliner__badge")!.textContent).toBe("9");

    outliner.updateNode("bg", { toggles: { visible: false } });
    outliner.refreshNode("bg");
    expect(outliner.body.querySelector("[data-id='bg']")).toBeTruthy();
    void rowBefore;
  });

  it("ignores unknown ids", () => {
    const outliner = new Outliner({ nodes: nodes() });
    expect(outliner.findNode("nope")).toBeNull();
    expect(outliner.updateNode("nope", { label: "x" })).toBe(outliner);
    expect(outliner.setExpanded("nope", false)).toBe(outliner);
    expect(outliner.setToggle("nope", "visible", false)).toBe(outliner);
  });

  it("paints row thumbnails when enabled", () => {
    const painted: string[] = [];
    const outliner = new Outliner({
      thumbnails: true,
      nodes: [{ id: "a", label: "A", paintThumb: canvas => painted.push(canvas.className) }]
    });

    expect(outliner.body.querySelector(".lg-outliner__thumb")).toBeTruthy();
    expect(painted).toEqual(["lg-outliner__thumb"]);
  });

  it("supports custom toggle sets", () => {
    const outliner = new Outliner({
      nodes: [{ id: "a", label: "A", toggles: { solo: true } }],
      toggles: [{ key: "solo", onIcon: "star", offIcon: "star", title: "独奏" }]
    });

    const toggle = outliner.body.querySelector<HTMLButtonElement>("[data-toggle='solo']")!;
    expect(toggle.title).toBe("独奏");
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
  });

  it("marks disabled rows and ignores clicks", () => {
    const onSelect = vi.fn();
    const outliner = new Outliner({ nodes: nodes(), onSelect });
    const disabledRow = outliner.body.querySelector<HTMLElement>("[data-id='fx']")!;

    expect(disabledRow.classList.contains("lg-outliner__row--disabled")).toBe(true);
    disabledRow.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("lets the app drag-reorder when enabled", () => {
    const onReorder = vi.fn();
    const outliner = new Outliner({ nodes: nodes(), draggable: true, onReorder });
    const [first, second] = rows(outliner);

    first.dispatchEvent(new Event("dragstart", { bubbles: true }));
    second.dispatchEvent(new MouseEvent("dragover", { bubbles: true, cancelable: true, clientY: 0 }));
    const drop = new MouseEvent("drop", { bubbles: true, cancelable: true, clientY: 0 });
    second.dispatchEvent(drop);

    expect(onReorder).toHaveBeenCalledWith("bg", "hero", expect.stringMatching(/before|inside|after/));
  });

  it("exposes filter and body elements plus appendTo", () => {
    const host = document.createElement("div");
    const outliner = new Outliner({ showFilter: true, nodes: nodes() });
    outliner.appendTo(host);

    expect(host.contains(outliner.root)).toBe(true);
    expect(outliner.filterElement).toBeTruthy();
    outliner.filterElement!.value = "特效";
    outliner.filterElement!.dispatchEvent(new Event("input"));
    expect(rows(outliner).map(row => row.dataset.id)).toEqual(["fx"]);
  });
});