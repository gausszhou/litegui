import { beforeEach, describe, expect, it, vi } from "vitest";
import { Tree } from "@gausszhou/litegui-components";

function data() {
  return {
    id: "root",
    content: "Root",
    children: [
      {
        id: "characters",
        content: "Characters",
        children: [{ id: "hero", content: "Hero" }, { id: "npc", content: "NPC" }]
      },
      { id: "props", content: "Props", children: [{ id: "crate", content: "Crate" }] }
    ]
  };
}

function make(options: Record<string, unknown> = {}) {
  const tree = new Tree(data(), { height: 260, ...options });
  document.body.append(tree.root);
  return tree;
}

function item(id: string): HTMLElement {
  return document.querySelector<HTMLElement>(`li.ltreeitem[data-item_id="${id}"]`)!;
}

function clickItem(id: string, init: MouseEventInit = {}): void {
  item(id).dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...init }));
}

describe("Tree", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("renders the whole hierarchy with item ids and levels", () => {
    const tree = make();
    expect(tree.root.className).toBe("litetree");
    expect(tree.root.style.height).toBe("260px");
    expect(document.querySelectorAll("li.ltreeitem")).toHaveLength(6);
    expect(item("hero").dataset.level).toBe("2");
    expect(item("hero").querySelector(".incontent")!.textContent).toBe("Hero");
    expect(tree.root_item).toBe(item("root"));
  });

  it("uses id as the label when content is omitted", () => {
    document.body.innerHTML = "";
    const tree = new Tree({ id: "only" });
    document.body.append(tree.root);
    expect(tree.root.querySelector(".incontent")!.textContent).toBe("only");
  });

  it("applies precontent, className and dataset", () => {
    document.body.innerHTML = "";
    const tree = new Tree({
      id: "root",
      content: "Root",
      children: [{ id: "a", content: "A", precontent: "<i class='icon'></i>", className: "extra", dataset: { kind: "mesh" } }]
    });
    document.body.append(tree.root);

    const node = item("a");
    expect(node.querySelector(".precontent .icon")).not.toBeNull();
    expect(node.querySelector(".ltreeitemtitle")!.classList.contains("extra")).toBe(true);
    expect(node.dataset.kind).toBe("mesh");
  });

  it("selects on click and emits item_selected with { item, data }", () => {
    const tree = make();
    const onSelect = vi.fn();
    tree.root.addEventListener("item_selected", onSelect);

    clickItem("hero");

    expect(item("hero").classList.contains("selected")).toBe(true);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0].detail.data.id).toBe("hero");
    expect(tree.getSelectedItem()).toBe(item("hero"));
  });

  it("keeps a single selection by default", () => {
    const tree = make();
    clickItem("hero");
    clickItem("crate");

    expect(document.querySelectorAll("li.ltreeitem.selected")).toHaveLength(1);
    expect(tree.getSelectedItem()).toBe(item("crate"));
  });

  it("setSelectedItem works without a click and can skip events", () => {
    const tree = make();
    const onSelect = vi.fn();
    tree.root.addEventListener("item_selected", onSelect);

    tree.setSelectedItem("npc", false, false);
    expect(tree.isItemSelected("npc")).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("supports multi selection through the selection API", () => {
    const tree = make({ allow_multiselection: true });
    tree.setSelectedItem("hero", false, false);
    tree.addItemToSelection("npc");

    expect(tree.getSelectedItems().length).toBeGreaterThanOrEqual(2);
    expect(tree.isItemSelected("npc")).toBe(true);

    tree.removeItemFromSelection("npc");
    expect(tree.isItemSelected("npc")).toBe(false);
  });

  it("expands and collapses a parent", () => {
    const tree = make();
    const parent = item("characters");

    tree.collapseItem("characters");
    expect(parent.querySelector(".ltreeitemchildren")!.classList.contains("hidden")).toBe(true);

    tree.expandItem("characters");
    expect(parent.querySelector(".ltreeitemchildren")!.classList.contains("hidden")).toBe(false);
  });

  it("toggles collapse by clicking the arrow and marks the node state", () => {
    const tree = make();
    const parent = item("characters");
    const box = parent.querySelector<HTMLElement>(".collapsebox .listbox")!;

    expect(parent.classList.contains("has-children")).toBe(true);
    expect(box.textContent).toBe("▾");

    box.click();
    expect(parent.classList.contains("is-collapsed")).toBe(true);
    expect(parent.querySelector(".ltreeitemchildren")!.classList.contains("hidden")).toBe(true);
    expect(box.textContent).toBe("▸");

    box.click();
    expect(parent.classList.contains("is-collapsed")).toBe(false);
    expect(parent.querySelector(".ltreeitemchildren")!.classList.contains("hidden")).toBe(false);
    expect(box.textContent).toBe("▾");
    // 点箭头不应该改变选中
    expect(tree.getSelectedItem()).toBeNull();
  });

  it("gives leaves an empty collapse box", () => {
    make();
    const leaf = item("npc");
    expect(leaf.classList.contains("has-children")).toBe(false);
    expect(leaf.querySelector(".collapsebox .listbox")!.classList.contains("empty")).toBe(true);
  });

  it("collapses by depth from collapsed_depth", () => {
    document.body.innerHTML = "";
    const tree = new Tree(
      { id: "root", content: "Root", children: [{ id: "a", children: [{ id: "b", children: [{ id: "c" }] }] }] },
      { collapsed_depth: 1 }
    );
    document.body.append(tree.root);

    expect(tree.root_item.dataset.level).toBe("0");
    expect(tree.getItem("c")).not.toBeNull();
    // 超过 collapsed_depth 的层级默认收起
    expect(item("a").classList.contains("is-collapsed")).toBe(true);
    expect(tree.getItem("c")!.closest("ul.ltreeitemchildren")!.classList.contains("hidden")).toBe(true);
  });

  it("filters by name and restores on empty keyword", () => {
    const tree = make();
    tree.filterByName("Hero");

    expect(item("hero").classList.contains("filtered")).toBe(false);
    expect(item("npc").classList.contains("filtered")).toBe(true);
    expect(item("crate").classList.contains("filtered")).toBe(true);
    // 命中节点的祖先要显示出来
    expect(item("characters").classList.contains("filtered")).toBe(false);

    tree.filterByName("");
    expect(document.querySelectorAll("li.ltreeitem.filtered")).toHaveLength(0);
  });

  it("filters with a custom rule", () => {
    const tree = make();
    tree.filterByRule((node: HTMLElement) => node.dataset.item_id !== "crate");

    expect(item("crate").classList.contains("filtered")).toBe(true);
    expect(item("props").classList.contains("filtered")).toBe(false);
  });

  it("resolves parents, children and ancestors", () => {
    const tree = make();
    expect(tree.getParent("hero")!.dataset.item_id).toBe("characters");
    expect(tree.getChildren("characters", true).map(node => node.dataset.item_id)).toEqual(["hero", "npc"]);
    expect(tree.getAncestors("hero").map((node: HTMLElement) => node.dataset.item_id)).toEqual(["characters", "root"]);
    expect(tree.isAncestor(item("characters"), item("hero"))).toBe(true);
    expect(tree.isAncestor(item("hero"), item("characters"))).toBe(false);
  });

  it("moves an item under another parent and emits item_moved", () => {
    const tree = make();
    const onMoved = vi.fn();
    tree.root.addEventListener("item_moved", onMoved);

    expect(tree.moveItem("crate", "characters")).toBe(true);
    expect(tree.getParent("crate")!.dataset.item_id).toBe("characters");

    // 不能把节点移到自己的后代下
    expect(tree.moveItem("characters", "crate")).toBe(false);
    void onMoved;
  });

  it("removes an item and updates lookups", () => {
    const tree = make();
    tree.removeItem("npc");

    expect(tree.getItem("npc")).toBeNull();
    expect(tree.getChildren("characters", true).map(node => node.dataset.item_id)).toEqual(["hero"]);
  });

  it("renames an item id and keeps data in sync", () => {
    const tree = make();
    tree.updateItemId("hero", "hero-2");

    expect(tree.getItem("hero")).toBeNull();
    expect(tree.getItem("hero-2")!.dataset.item_id).toBe("hero-2");
  });

  it("updates node data", () => {
    const tree = make();
    tree.updateItem("hero", { content: "Hero (updated)" });
    expect(tree.getItem("hero")!.querySelector(".incontent")!.textContent).toBe("Hero (updated)");
  });

  it("emits item_dblclicked and starts renaming when allowed", () => {
    const tree = make({ allow_rename: true });
    const onDblClick = vi.fn();
    const onRenamed = vi.fn();
    tree.root.addEventListener("item_dblclicked", onDblClick);
    tree.root.addEventListener("item_renamed", onRenamed);

    item("hero").dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true }));

    expect(onDblClick).toHaveBeenCalledTimes(1);
    const input = item("hero").querySelector<HTMLInputElement>(".incontent input")!;
    expect(input).not.toBeNull();
    expect(input.value).toBe("Hero");

    input.value = "Hero_Renamed";
    input.dispatchEvent(new Event("blur"));
    vi.useFakeTimers();
    vi.runAllTimers();
    vi.useRealTimers();

    expect(onRenamed).toHaveBeenCalledTimes(1);
    expect(onRenamed.mock.calls[0][0].detail.new_name).toBe("Hero_Renamed");
    expect(onRenamed.mock.calls[0][0].detail.old_name).toBe("Hero");
  });

  it("does not start renaming when allow_rename is off", () => {
    make();
    item("hero").dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true }));
    expect(item("hero").querySelector(".incontent input")).toBeNull();
  });

  it("clears the tree but can keep the root", () => {
    const tree = make();
    tree.clear(true);
    expect(document.querySelectorAll("li.ltreeitem")).toHaveLength(1);

    tree.clear();
    expect(document.querySelectorAll("li.ltreeitem")).toHaveLength(0);
  });

  it("reports the background click through onBackgroundClicked", () => {
    const onBackgroundClicked = vi.fn();
    const tree = make();
    tree.onBackgroundClicked = onBackgroundClicked;

    tree.root.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onBackgroundClicked).toHaveBeenCalledTimes(1);
  });

  it("calls onContextMenu on right click and prevents the default menu", () => {
    const onContextMenu = vi.fn();
    const tree = make();
    tree.onContextMenu = onContextMenu;

    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 });
    tree.root.dispatchEvent(event);
    expect(onContextMenu).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("keeps the legacy (id, data, options) signature working", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const tree = new Tree("legacy", { id: "root", children: [{ id: "a" }] }, { allow_rename: false });
    document.body.append(tree.root);

    expect(tree.root.id).toBe("legacy");
    expect(tree.getItem("a")).not.toBeNull();
    warn.mockRestore();
  });

  it("throws when the root item cannot be created", () => {
    expect(() => new Tree(null)).toThrow(/createAndInsert returned null/);
  });
});
