import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommandPalette, type CommandPaletteItem } from "@gausszhou/litegui-components";

const items: CommandPaletteItem[] = [
  { id: "new", label: "New Document", category: ["File"], shortcut: "Ctrl+N", run: vi.fn() },
  { id: "fmt", label: "Format Document", category: ["Edit"], shortcut: "Shift+Alt+F" },
  { id: "zoom", label: "Zoom In", category: ["View"], hint: "×1.2" },
  { id: "off", label: "Unavailable Command", category: ["Help"], disabled: true }
];

function rowLabels(): string[] {
  return [...document.querySelectorAll(".lg-command-palette__label")].map(node => node.textContent ?? "");
}

describe("CommandPalette", () => {
  let palette: CommandPalette;

  beforeEach(() => {
    document.body.innerHTML = "";
    palette = new CommandPalette({ items, title: "Commands" });
  });

  it("stays out of the DOM until opened", () => {
    expect(palette.isOpen).toBe(false);
    expect(document.querySelector(".lg-command-palette")).toBeNull();

    palette.open();
    expect(palette.isOpen).toBe(true);
    expect(document.querySelector(".lg-command-palette")).toBe(palette.root);
    expect(document.activeElement).toBe(palette.input);
  });

  it("lists every item on an empty query and keeps a stable order", () => {
    palette.open();
    expect(rowLabels()).toHaveLength(4);
    expect(palette.getResults()[0].label).toBe("New Document");
    expect(document.querySelector(".lg-command-palette__footer")?.textContent).toContain("Esc");
  });

  it("filters by subsequence and highlights matched characters", () => {
    palette.open("fmt");
    expect(rowLabels()).toEqual(["Format Document"]);
    const marks = [...document.querySelectorAll(".lg-command-palette__match")].map(node => node.textContent);
    expect(marks.join("").toLowerCase()).toBe("fmt");
  });

  it("ranks prefix and word-start hits above scattered matches", () => {
    palette.open("do");
    const labels = rowLabels();
    expect(labels[0]).toBe("Format Document");
    expect(labels).toContain("New Document");
  });

  it("matches keywords and category text", () => {
    const scoped = new CommandPalette({
      items: [{ label: "Toggle Sidebar", category: ["Window"], keywords: "panel drawer" }]
    });
    scoped.open("drawer");
    expect(scoped.getResults()).toHaveLength(1);
    scoped.destroy();

    scoped.setItems([{ label: "Toggle Sidebar", category: ["Window"] }]);
    scoped.open("window");
    expect(scoped.getResults()).toHaveLength(1);
    scoped.destroy();
  });

  it("moves the active row with the arrow keys and keeps it in range", () => {
    palette.open();
    const active = () => document.querySelector(".lg-command-palette__item.is-active");

    palette.input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(active()?.getAttribute("data-index")).toBe("1");
    expect(palette.input.getAttribute("aria-activedescendant")).toBe(active()?.id);

    palette.input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    palette.input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    expect(active()?.getAttribute("data-index")).toBe("0");

    palette.input.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    expect(active()?.getAttribute("data-index")).toBe("3");
  });

  it("runs the active item with Enter and closes", () => {
    const run = vi.fn();
    const onRun = vi.fn();
    const scoped = new CommandPalette({ items: [{ id: "x", label: "Run Me", run }, { label: "Other" }], onRun });
    scoped.open();
    scoped.input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));

    expect(run).toHaveBeenCalledTimes(1);
    expect(onRun.mock.calls[0][0].id).toBe("x");
    expect(scoped.isOpen).toBe(false);
    scoped.destroy();
  });

  it("runs an item on click and emits run", () => {
    const seen: string[] = [];
    palette.on("run", event => seen.push((event as CommandPaletteItem).label));
    palette.open();

    (document.querySelectorAll(".lg-command-palette__item")[1] as HTMLElement).click();
    expect(seen).toEqual(["Format Document"]);
    expect(palette.isOpen).toBe(false);
  });

  it("ignores disabled items", () => {
    const run = vi.fn();
    const scoped = new CommandPalette({ items: [{ label: "Nope", disabled: true, run }] });
    scoped.open();
    (document.querySelector(".lg-command-palette__item") as HTMLElement).click();
    expect(run).not.toHaveBeenCalled();
    expect(scoped.isOpen).toBe(true);
    scoped.destroy();
  });

  it("closes on Escape and on backdrop click", () => {
    const onClose = vi.fn();
    palette = new CommandPalette({ items, onClose });
    palette.open();
    palette.input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(palette.isOpen).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);

    palette.open();
    palette.root.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    expect(palette.isOpen).toBe(false);
  });

  it("shows the empty state when nothing matches", () => {
    palette = new CommandPalette({ items, emptyText: "空空如也" });
    palette.open("zzzz");
    expect(document.querySelector(".lg-command-palette__empty")?.textContent).toBe("空空如也");
    expect(document.querySelectorAll(".lg-command-palette__item")).toHaveLength(0);
    expect(palette.getActiveItem()).toBeNull();
  });

  it("rebuilds lazily while open through setItems and refresh", () => {
    const dynamic = vi.fn(() => [{ label: `Tick ${dynamic.mock.calls.length}` }]);
    const scoped = new CommandPalette({ items: dynamic });
    scoped.open();
    expect(rowLabels()).toEqual(["Tick 1"]);

    scoped.refresh();
    expect(rowLabels()).toEqual(["Tick 2"]);

    scoped.setItems([{ label: "Replaced" }]);
    expect(rowLabels()).toEqual(["Replaced"]);
    scoped.destroy();
  });

  it("supports a custom scoring function and maxResults", () => {
    palette = new CommandPalette({
      items: [
        { label: "Alpha", priority: 3 } as CommandPaletteItem,
        { label: "Beta", priority: 1 } as CommandPaletteItem
      ],
      score: item => (item as CommandPaletteItem & { priority: number }).priority,
      maxResults: 1
    });
    palette.open();
    expect(rowLabels()).toEqual(["Alpha"]);
  });

  it("toggles, exposes the query and passes attrs through", () => {
    palette = new CommandPalette({
      items: [{ id: "k", label: "With attrs", attrs: { "data-command": "k" } }]
    });
    palette.toggle();
    expect(palette.isOpen).toBe(true);

    palette.setQuery("attrs");
    expect(palette.query).toBe("attrs");
    expect(rowLabels()).toEqual(["With attrs"]);
    expect(document.querySelector("[data-command='k']")).not.toBeNull();

    palette.toggle();
    expect(palette.isOpen).toBe(false);
  });

  it("honours a custom container and cleans up on destroy", () => {
    const host = document.createElement("div");
    host.id = "palette-host";
    document.body.append(host);

    const scoped = new CommandPalette({ items, container: host });
    scoped.open();
    expect(host.querySelector(".lg-command-palette")).toBe(scoped.root);

    scoped.destroy();
    expect(document.querySelector(".lg-command-palette")).toBeNull();
    expect(host.contains(scoped.root)).toBe(false);
  });

  it("keeps an app-supplied class name and aria wiring", () => {
    palette = new CommandPalette({ items, className: "app-palette", title: "App Commands" });
    palette.open();
    expect(palette.root.classList.contains("app-palette")).toBe(true);
    expect(palette.dialog.getAttribute("aria-modal")).toBe("true");
    expect(palette.dialog.getAttribute("aria-label")).toBe("App Commands");
    expect(palette.input.getAttribute("aria-controls")).toBe(palette.list.id);
    expect(palette.dialog.contains(palette.input)).toBe(true);
  });
});
