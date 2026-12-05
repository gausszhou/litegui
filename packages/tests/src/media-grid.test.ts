import { beforeEach, describe, expect, it, vi } from "vitest";
import { MediaGrid, ThumbnailStrip, type MediaGridItem, type ThumbnailStripItem } from "@gausszhou/litegui-components";

function stripItems(): ThumbnailStripItem[] {
  return [
    { id: "a", label: "A.jpg", meta: "4000×3000", badge: "1" },
    { id: "b", label: "B.jpg", color: "#556677" },
    { id: "c", label: "C.jpg", disabled: true }
  ];
}

function makeStrip(overrides: Record<string, unknown> = {}) {
  const strip = new ThumbnailStrip({ items: stripItems(), ...overrides });
  document.body.append(strip.root);
  return strip;
}

function stripItem(id: string): HTMLElement {
  return document.querySelector<HTMLElement>(`.lg-thumbnail-strip__item[data-item-id="${id}"]`)!;
}

function mediaItems(): MediaGridItem[] {
  return [
    { id: "m1", label: "clip-01.mp4", kind: "video", duration: 12 },
    { id: "m2", label: "music.wav", kind: "audio", duration: 75 },
    { id: "m3", label: "still.png", kind: "image" },
    { id: "m4", label: "locked.mov", kind: "video", disabled: true }
  ];
}

function makeGrid(overrides: Record<string, unknown> = {}) {
  const grid = new MediaGrid({ items: mediaItems(), ...overrides });
  document.body.append(grid.root);
  return grid;
}

function gridItem(id: string): HTMLElement {
  return document.querySelector<HTMLElement>(`.lg-media-grid__item[data-item-id="${id}"]`)!;
}

function click(element: HTMLElement, init: MouseEventInit = {}): void {
  element.dispatchEvent(new MouseEvent("click", { bubbles: true, ...init }));
}

describe("ThumbnailStrip", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("渲染条目、标签、角标与禁用态", () => {
    makeStrip();
    expect(document.querySelectorAll(".lg-thumbnail-strip__item")).toHaveLength(3);
    expect(stripItem("a").querySelector(".lg-thumbnail-strip__label")!.textContent).toBe("A.jpg4000×3000");
    expect(stripItem("a").querySelector(".lg-thumbnail-strip__badge")!.textContent).toBe("1");
    expect(stripItem("b").querySelector<HTMLElement>(".lg-thumbnail-strip__thumb")!.style.backgroundColor).toBe("rgb(85, 102, 119)");
    expect(stripItem("c").hasAttribute("disabled")).toBe(true);
  });

  it("点击选中并派发 select，禁用项不响应", () => {
    const strip = makeStrip();
    const onSelect = vi.fn();
    strip.on("select", onSelect);
    click(stripItem("a"));
    expect(strip.getActive()!.id).toBe("a");
    expect(stripItem("a").classList.contains("lg-thumbnail-strip__item--active")).toBe(true);
    expect(onSelect).toHaveBeenCalledWith({ item: expect.objectContaining({ id: "a" }), index: 0 });

    click(stripItem("c"));
    expect(strip.getActive()!.id).toBe("a");
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("双击派发 activate", () => {
    const strip = makeStrip();
    const onActivate = vi.fn();
    strip.on("activate", onActivate);
    stripItem("b").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(onActivate).toHaveBeenCalledWith({ item: expect.objectContaining({ id: "b" }), index: 1 });
  });

  it("方向键跳过禁用项，Home/End 到两端", () => {
    const strip = makeStrip();
    strip.root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(strip.getActive()!.id).toBe("a");
    strip.root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(strip.getActive()!.id).toBe("b");
    // c 禁用，继续右移停在 b
    strip.root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(strip.getActive()!.id).toBe("b");
    strip.root.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    expect(strip.getActive()!.id).toBe("a");
    strip.root.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    expect(strip.getActive()!.id).toBe("b");
  });

  it("右键菜单载荷带条目与坐标，空白处 item 为 null", () => {
    const strip = makeStrip();
    const onContextMenu = vi.fn();
    strip.on("contextmenu", onContextMenu);
    stripItem("a").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 12, clientY: 34 }));
    expect(onContextMenu).toHaveBeenCalledWith(expect.objectContaining({ index: 0, clientX: 12, clientY: 34 }));
    strip.track.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
    expect(onContextMenu).toHaveBeenLastCalledWith(expect.objectContaining({ item: null, index: -1 }));
  });

  it("增删改条目会重绘并保留合法选中", () => {
    const strip = makeStrip();
    strip.setActive("b");
    strip.updateItem("b", { label: "B-renamed.jpg" });
    expect(stripItem("b").querySelector(".lg-thumbnail-strip__label")!.textContent).toBe("B-renamed.jpg");
    expect(strip.getActive()!.id).toBe("b");

    strip.addItem({ id: "d", label: "D.jpg" });
    expect(document.querySelectorAll(".lg-thumbnail-strip__item")).toHaveLength(4);

    strip.removeItem("b");
    expect(strip.getActive()).toBeNull();
    expect(document.querySelectorAll(".lg-thumbnail-strip__item")).toHaveLength(3);
  });

  it("setItems 会清掉已不存在的选中项", () => {
    const strip = makeStrip();
    strip.setActive("a");
    strip.setItems([{ id: "z", label: "Z.jpg" }]);
    expect(strip.getActive()).toBeNull();
  });

  it("destroy 清空 DOM 与数据", () => {
    const strip = makeStrip();
    strip.destroy();
    expect(document.querySelector(".lg-thumbnail-strip")).toBeNull();
    expect(strip.getItems()).toEqual([]);
  });
});

describe("MediaGrid", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("渲染条目、类型图标、时长与禁用态", () => {
    makeGrid();
    expect(document.querySelectorAll(".lg-media-grid__item")).toHaveLength(4);
    expect(gridItem("m1").querySelector(".lg-media-grid__kind")!.textContent).toBe("▶");
    expect(gridItem("m1").querySelector(".lg-media-grid__duration")!.textContent).toBe("0:12");
    expect(gridItem("m2").querySelector(".lg-media-grid__duration")!.textContent).toBe("1:15");
    expect(gridItem("m4").getAttribute("aria-disabled")).toBe("true");
  });

  it("空列表显示 emptyText", () => {
    const grid = new MediaGrid({ items: [], emptyText: "素材箱是空的" });
    document.body.append(grid.root);
    expect(document.querySelector(".lg-media-grid__empty")!.textContent).toBe("素材箱是空的");
  });

  it("单选模式点击替换选中", () => {
    const grid = makeGrid();
    const onSelect = vi.fn();
    grid.on("select", onSelect);
    click(gridItem("m1"));
    click(gridItem("m3"));
    expect(grid.getSelectedIds()).toEqual(["m3"]);
    expect(gridItem("m3").classList.contains("lg-media-grid__item--selected")).toBe(true);
    expect(onSelect).toHaveBeenLastCalledWith({
      selection: [expect.objectContaining({ id: "m3" })],
      item: expect.objectContaining({ id: "m3" })
    });
  });

  it("多选模式支持 Ctrl 切换与 Shift 区间", () => {
    const grid = makeGrid({ selectable: "multi" });
    click(gridItem("m1"));
    click(gridItem("m3"), { metaKey: true });
    expect(grid.getSelectedIds().sort()).toEqual(["m1", "m3"]);

    // Shift 从锚点（m3）扩到 m2，替换先前选择
    click(gridItem("m2"), { shiftKey: true });
    expect(grid.getSelectedIds().sort()).toEqual(["m2", "m3"]);

    // Ctrl 再点一次切掉 m2（Shift 时 m1 已被替换掉）
    click(gridItem("m2"), { metaKey: true });
    expect(grid.getSelectedIds().sort()).toEqual(["m3"]);
  });

  it("Shift 区间跳过禁用项", () => {
    const grid = new MediaGrid({
      selectable: "multi",
      items: [
        { id: "a", label: "a.png" },
        { id: "b", label: "b.png", disabled: true },
        { id: "c", label: "c.png" }
      ]
    });
    document.body.append(grid.root);
    click(gridItem("a"));
    click(gridItem("c"), { shiftKey: true });
    expect(grid.getSelectedIds().sort()).toEqual(["a", "c"]);
  });

  it("点击空白清空选中并回调 null", () => {
    const grid = makeGrid();
    const onSelect = vi.fn();
    grid.on("select", onSelect);
    click(gridItem("m1"));
    click(grid.itemsLayer);
    expect(grid.getSelectedIds()).toEqual([]);
    expect(onSelect).toHaveBeenLastCalledWith({ selection: [], item: null });
  });

  it("双击与 Enter 打开", () => {
    const grid = makeGrid();
    const onOpen = vi.fn();
    grid.on("open", onOpen);
    gridItem("m2").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(onOpen).toHaveBeenLastCalledWith(expect.objectContaining({ id: "m2" }));

    click(gridItem("m1"));
    grid.root.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(onOpen).toHaveBeenLastCalledWith(expect.objectContaining({ id: "m1" }));
  });

  it("方向键移动选中，空格切换多选", () => {
    const grid = makeGrid({ selectable: "multi" });
    // 首次按方向键从第一个条目开始移动
    grid.root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(grid.getSelectedIds()).toEqual(["m2"]);
    grid.root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(grid.getSelectedIds()).toEqual(["m3"]);
    // 空格切换：m3 已在选中里，取消后为空
    grid.root.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(grid.getSelectedIds()).toEqual([]);
  });

  it("右键载荷带条目与坐标，空白处 item 为 null", () => {
    const grid = makeGrid();
    const onContextMenu = vi.fn();
    grid.on("contextmenu", onContextMenu);
    gridItem("m1").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 5, clientY: 6 }));
    expect(onContextMenu).toHaveBeenLastCalledWith(expect.objectContaining({ index: 0, clientX: 5, clientY: 6 }));
    grid.itemsLayer.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
    expect(onContextMenu).toHaveBeenLastCalledWith(expect.objectContaining({ item: null, index: -1 }));
  });

  it("setSelection / clearSelection 同步 DOM 但不派发 select", () => {
    const grid = makeGrid({ selectable: "multi" });
    const onSelect = vi.fn();
    grid.on("select", onSelect);
    grid.setSelection(["m1", "m2", "nope"]);
    expect(grid.getSelectedIds().sort()).toEqual(["m1", "m2"]);
    grid.clearSelection();
    expect(grid.getSelectedIds()).toEqual([]);
    expect(onSelect).not.toHaveBeenCalled();
    grid.clearSelection(true);
    expect(onSelect).toHaveBeenCalledWith({ selection: [], item: null });
  });

  it("增删改条目后选中态与 DOM 一致", () => {
    const grid = makeGrid();
    click(gridItem("m1"));
    grid.updateItem("m1", { label: "renamed.mp4" });
    expect(gridItem("m1").querySelector(".lg-media-grid__label")!.textContent).toBe("renamed.mp4");
    expect(gridItem("m1").classList.contains("lg-media-grid__item--selected")).toBe(true);

    grid.addItem({ id: "m5", label: "new.png", kind: "image" });
    expect(document.querySelectorAll(".lg-media-grid__item")).toHaveLength(5);

    grid.removeItem("m1");
    expect(grid.getSelectedIds()).toEqual([]);
    expect(document.querySelectorAll(".lg-media-grid__item")).toHaveLength(4);
  });

  it("固定列数写入 CSS 变量", () => {
    const grid = makeGrid({ columns: 4, itemHeight: 80, minColumnWidth: 150 });
    expect(grid.root.dataset.fixedColumns).toBe("true");
    expect(grid.root.style.getPropertyValue("--lg-media-grid-columns")).toBe("4");
    expect(grid.root.style.getPropertyValue("--lg-media-grid-item-height")).toBe("80px");
    expect(grid.root.style.getPropertyValue("--lg-media-grid-min")).toBe("150px");
  });

  it("destroy 清空 DOM 与数据", () => {
    const grid = makeGrid();
    grid.destroy();
    expect(document.querySelector(".lg-media-grid")).toBeNull();
    expect(grid.getItems()).toEqual([]);
  });
});
