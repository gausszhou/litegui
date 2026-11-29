import { describe, expect, it, vi } from "vitest";
import { StatusBar } from "@gausszhou/litegui-components";

describe("StatusBar items API", () => {
  it("adds left/right items with icons and labels", () => {
    const bar = new StatusBar();
    const left = bar.addItem({ id: "branch", align: "left", label: "main", icon: "link" });
    bar.addItem({ id: "info", label: "355×200", icon: "info" });

    expect(left.parentElement).toBe(bar.leftElement);
    expect(left.querySelector(".lg-status-bar__icon svg")).toBeTruthy();
    expect(left.querySelector(".lg-status-bar__label")!.textContent).toBe("main");

    const right = bar.getItem("info")!;
    expect(right.parentElement).toBe(bar.rightElement);
    expect(right.textContent).toContain("355×200");
  });

  it("updates an existing item in place", () => {
    const bar = new StatusBar();
    const element = bar.addItem({ id: "zoom", label: "100%" });

    bar.updateItem("zoom", { label: "150%", title: "缩放" });

    expect(bar.getItem("zoom")).toBe(element);
    expect(element.textContent).toContain("150%");
    expect(element.title).toBe("缩放");
    expect(bar.root.textContent!.match(/150%/g)).toHaveLength(1);
  });

  it("removes items and lists ids", () => {
    const bar = new StatusBar();
    bar.addItem({ id: "a", label: "a" });
    bar.addItem({ id: "b", label: "b" });

    expect(bar.itemIds()).toEqual(["a", "b"]);
    bar.removeItem("a");
    expect(bar.itemIds()).toEqual(["b"]);
    expect(bar.root.textContent).not.toContain("a");
    expect(bar.removeItem("missing")).toBe(bar);
  });

  it("keeps items ordered by the order option", () => {
    const bar = new StatusBar();
    bar.addItem({ id: "last", label: "3", order: 30 });
    bar.addItem({ id: "first", label: "1", order: 10 });
    bar.addItem({ id: "middle", label: "2", order: 20 });

    const labels = [...bar.rightElement.querySelectorAll(".lg-status-bar__label")].map(node => node.textContent);
    expect(labels).toEqual(["1", "2", "3"]);
  });

  it("supports clickable items via mouse and keyboard", () => {
    const bar = new StatusBar();
    const onClick = vi.fn();
    bar.addItem({ id: "click", label: "点击", onClick });

    const element = bar.getItem("click")!;
    expect(element.getAttribute("role")).toBe("button");
    expect(element.classList.contains("lg-status-bar__item--action")).toBe(true);

    element.click();
    expect(onClick).toHaveBeenCalledTimes(1);

    element.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("supports accent styling", () => {
    const bar = new StatusBar();
    const element = bar.addItem({ id: "version", label: "v1", accent: true });
    expect(element.classList.contains("lg-status-bar__accent")).toBe(true);
  });

  it("keeps the legacy setLeft/setRight API working alongside items", () => {
    const bar = new StatusBar({ left: "Ready", right: ["a"], accent: "v1" });
    bar.addItem({ id: "item", label: "b" });

    expect(bar.getLeft()).toBe("Ready");
    bar.setLeft("Done");
    expect(bar.getLeft()).toBe("Done");
    expect(bar.itemIds()).toEqual(["item"]);
    expect(bar.root.textContent).toContain("Done");
    expect(bar.root.textContent).toContain("b");
    expect(bar.root.textContent).toContain("v1");
  });
});