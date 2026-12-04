import { describe, expect, it, vi } from "vitest";
import { Container, Split } from "@gausszhou/litegui-components";

function stubRect(element: HTMLElement, width: number, height = 400): void {
  element.getBoundingClientRect = () =>
    ({
      width,
      height,
      top: 0,
      left: 0,
      right: width,
      bottom: height,
      x: 0,
      y: 0,
      toJSON: () => ({})
    }) as DOMRect;
}

describe("Split (draggable)", () => {
  it("inserts a splitbar between adjacent sections by default", () => {
    const split = new Split([50, 50], { vertical: false });

    expect(split.bars).toHaveLength(1);
    expect(split.root.querySelector(".lg-split__bar")).toBe(split.bars[0]);
    expect(split.bars[0].getAttribute("role")).toBe("separator");
    expect(split.bars[0].getAttribute("aria-orientation")).toBe("vertical");
    expect(split.sections[0].element.style.width).toBe("50%");
  });

  it("keeps the old layout untouched when resizable is false", () => {
    const split = new Split([50, 50], { vertical: true, resizable: false });

    expect(split.bars).toHaveLength(0);
    expect(split.root.querySelectorAll(".lg-split__bar")).toHaveLength(0);
    expect(split.sections[0].element.style.height).toBe("50%");
  });

  it("adds a bar when a section is appended", () => {
    const split = new Split(["200px", "calc(100% - 200px)"], { vertical: false });
    const extra = split.addSection({ width: "25%" });

    expect(split.bars).toHaveLength(2);
    expect(split.sections[2]).toBe(extra);
    expect(split.root.lastElementChild).toBe(extra.element);
  });

  it("resizes with the keyboard and emits resize", () => {
    const onResize = vi.fn();
    const split = new Split([30, 70], { vertical: false, minSectionSize: 50, onResize });
    stubRect(split.root, 1000);
    stubRect(split.sections[0].element, 300);
    stubRect(split.sections[1].element, 700);

    const event = new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true });
    split.bars[0].dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(split.sections[0].element.style.width).toBe("31%");
    expect(split.sections[1].element.style.width).toBe("69%");
    expect(onResize).toHaveBeenCalledOnce();
  });

  it("clamps keyboard resizing to the minimum section size", () => {
    const split = new Split([10, 90], { vertical: false, minSectionSize: 50 });
    stubRect(split.root, 1000);
    stubRect(split.sections[0].element, 100);
    stubRect(split.sections[1].element, 900);

    split.bars[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", shiftKey: true, bubbles: true }));

    expect(split.sections[0].element.style.width).toBe("5%");
    expect(split.sections[1].element.style.width).toBe("95%");
  });

  it("equalizes the two adjacent sections on double click", () => {
    const split = new Split([20, 80], { vertical: false });
    stubRect(split.root, 1000);
    stubRect(split.sections[0].element, 200);
    stubRect(split.sections[1].element, 800);

    split.bars[0].dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));

    expect(split.sections[0].element.style.width).toBe("50%");
    expect(split.sections[1].element.style.width).toBe("50%");
  });

  it("sets sizes from persisted layout", () => {
    const split = new Split([50, 50], { vertical: true });

    split.setSizes([25, 75]);

    expect(split.sections[0].element.style.height).toBe("25%");
    expect(split.sections[1].element.style.height).toBe("75%");
  });

  it("exposes measured sizes", () => {
    const split = new Split([30, 70], { vertical: false });
    stubRect(split.root, 1000);
    stubRect(split.sections[0].element, 300);
    stubRect(split.sections[1].element, 700);

    expect(split.getSizes().map(size => Math.round(size))).toEqual([30, 70]);
  });

  it("writes the resize state on the nearest container instead of body", () => {
    const split = new Split([50, 50], { vertical: false });
    stubRect(split.root, 1000);
    stubRect(split.sections[0].element, 500);
    stubRect(split.sections[1].element, 500);

    const container = new Container();
    container.append(split.root);
    document.body.appendChild(container.root);

    split.bars[0].dispatchEvent(new MouseEvent("pointerdown", { button: 0, clientX: 100, bubbles: true, cancelable: true }));

    expect(container.root.getAttribute("data-lg-state")).toBe("split-resize-x");
    expect(document.body.classList.contains("lg-split-resizing-x")).toBe(false);

    window.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));

    expect(container.root.hasAttribute("data-lg-state")).toBe(false);
  });

  it("falls back to the legacy body class when there is no container", () => {
    const split = new Split([50, 50], { vertical: true });
    stubRect(split.root, 500);
    stubRect(split.sections[0].element, 250);
    stubRect(split.sections[1].element, 250);
    document.body.appendChild(split.root);

    split.bars[0].dispatchEvent(new MouseEvent("pointerdown", { button: 0, clientY: 100, bubbles: true, cancelable: true }));
    expect(document.body.classList.contains("lg-split-resizing-y")).toBe(true);

    window.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    expect(document.body.classList.contains("lg-split-resizing-y")).toBe(false);
  });
});