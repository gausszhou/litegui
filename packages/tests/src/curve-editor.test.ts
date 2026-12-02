import { describe, expect, it, vi } from "vitest";
import {
  CurveEditor,
  IDENTITY_POINTS,
  bezierEasing,
  normalizePoints,
  sampleToneCurve
} from "@gausszhou/litegui-components";

const SIZE = 200;

function stubRect(element: HTMLElement | SVGElement, width: number, height: number): void {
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

/** 建一个 200×200 的编辑器（*内容区* = 180×180，四周留 10px padding）。 */
function editor(options: ConstructorParameters<typeof CurveEditor>[0] = {}): CurveEditor {
  const instance = new CurveEditor(options);
  stubRect(instance.plot, SIZE, SIZE);
  instance.setSize(SIZE, SIZE);
  return instance;
}

function handlePosition(instance: CurveEditor, index: number): { x: number; y: number } {
  const circle = instance.root.querySelectorAll(".lg-curve-editor__handle")[index] as SVGCircleElement;
  return { x: Number(circle.getAttribute("cx")), y: Number(circle.getAttribute("cy")) };
}

function pointer(target: Element, type: string, init: MouseEventInit): MouseEvent {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

describe("CurveEditor", () => {
  it("renders the plot scaffolding and exposes BEM hooks", () => {
    const instance = editor({ label: "影调曲线", className: "app-curve" });

    expect(instance.root.classList.contains("lg-curve-editor")).toBe(true);
    expect(instance.root.classList.contains("app-curve")).toBe(true);
    expect(instance.root.getAttribute("role")).toBe("application");
    expect(instance.root.getAttribute("aria-label")).toBe("影调曲线");
    expect(instance.root.querySelector(".lg-curve-editor__curve")).not.toBeNull();
    expect(instance.root.querySelector(".lg-curve-editor__identity")).not.toBeNull();
    expect(instance.root.dataset.mode).toBe("points");
    expect(instance.root.dataset.points).toBe("2");
    expect(instance.plot.getAttribute("viewBox")).toBe("0 0 200 200");
  });

  it("defaults to the identity curve", () => {
    const instance = editor();

    expect(instance.getPoints()).toEqual(IDENTITY_POINTS);
    for (const x of [0, 0.25, 0.5, 0.75, 1]) {
      expect(instance.sample(x)).toBeCloseTo(x, 5);
    }
  });

  it("interpolates monotonically between control points", () => {
    const points = [
      { x: 0, y: 0 },
      { x: 0.25, y: 0.1 },
      { x: 0.5, y: 0.5 },
      { x: 0.75, y: 0.9 },
      { x: 1, y: 1 }
    ];

    // 相邻控制点之间输出必须单调递增（Fritsch–Carlson 不过冲）
    for (let x = 0; x < 1; x += 0.02) {
      expect(sampleToneCurve(points, x + 0.02)).toBeGreaterThanOrEqual(sampleToneCurve(points, x) - 1e-9);
    }
    expect(sampleToneCurve(points, 0.5)).toBeCloseTo(0.5, 3);
    expect(sampleToneCurve(points, 0.1)).toBeGreaterThan(0);
    expect(sampleToneCurve(points, 0.1)).toBeLessThan(0.5);
  });

  it("clamps and sorts control points, keeping the endpoints pinned", () => {
    const normalized = normalizePoints([
      { x: 0.8, y: 1.4 },
      { x: -0.2, y: -0.5 },
      { x: 0.4, y: 0.4 },
      { x: 0.42, y: 0.5 }
    ]);

    expect(normalized[0].x).toBe(0);
    expect(normalized[normalized.length - 1].x).toBe(1);
    expect(normalized.every(point => point.y >= 0 && point.y <= 1)).toBe(true);
    for (let index = 1; index < normalized.length; index += 1) {
      expect(normalized[index].x).toBeGreaterThan(normalized[index - 1].x);
    }
  });

  it("adds a point on click at the curve value and drags it", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    const instance = editor({ onChange, onCommit });

    // 点击内容区正中（x = 0.5）后立刻拖到右上
    pointer(instance.plot, "pointerdown", { clientX: 100, clientY: 100 });
    expect(instance.root.dataset.points).toBe("3");
    const inserted = instance.getPoints()[1];
    expect(inserted.x).toBeCloseTo(0.5, 1);
    expect(inserted.y).toBeCloseTo(0.5, 1);
    expect(onCommit).not.toHaveBeenCalled();

    pointer(instance.plot, "pointermove", { clientX: 140, clientY: 60 });
    pointer(instance.plot, "pointerup", {});

    const moved = instance.getPoints()[1];
    expect(moved.x).toBeGreaterThan(0.6);
    expect(moved.y).toBeGreaterThan(0.6);
    expect(onChange).toHaveBeenCalled();
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it("keeps the endpoints pinned while dragging them", () => {
    const instance = editor();

    const start = handlePosition(instance, 0);
    pointer(instance.plot, "pointerdown", { clientX: start.x, clientY: start.y });
    pointer(instance.plot, "pointermove", { clientX: start.x + 90, clientY: 150 });
    pointer(instance.plot, "pointerup", {});

    const [first] = instance.getPoints();
    expect(first.x).toBe(0);
    expect(first.y).toBeCloseTo(1 - (150 - 10) / 180, 2);
  });

  it("removes an interior point on double click but keeps the endpoints", () => {
    const instance = editor({
      points: [
        { x: 0, y: 0 },
        { x: 0.5, y: 0.6 },
        { x: 1, y: 1 }
      ]
    });

    const inner = handlePosition(instance, 1);
    pointer(instance.plot, "dblclick", { clientX: inner.x, clientY: inner.y });
    expect(instance.root.dataset.points).toBe("2");

    const endpoint = handlePosition(instance, 0);
    pointer(instance.plot, "dblclick", { clientX: endpoint.x, clientY: endpoint.y });
    expect(instance.root.dataset.points).toBe("2");
  });

  it("nudges the active point with the arrow keys and commits on key up", () => {
    const onCommit = vi.fn();
    const instance = editor({
      points: [
        { x: 0, y: 0 },
        { x: 0.5, y: 0.5 },
        { x: 1, y: 1 }
      ],
      onCommit
    });
    instance.root.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(instance.getActiveIndex()).toBe(1);

    const event = new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true });
    instance.root.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(instance.getPoints()[1].y).toBeCloseTo(0.5 + 1 / 128, 5);

    instance.root.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowUp", bubbles: true }));
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it("switches to bezier mode with two handles and samples the easing", () => {
    const instance = editor({ mode: "bezier", bezier: [0.33, 0, 0.67, 1] });

    expect(instance.root.dataset.mode).toBe("bezier");
    expect(instance.root.querySelectorAll(".lg-curve-editor__handle")).toHaveLength(2);
    expect(instance.getBezier()).toEqual([0.33, 0, 0.67, 1]);
    // ease-in-out 在 0.5 处穿过 0.5，且两端钳住
    expect(instance.sample(0)).toBe(0);
    expect(instance.sample(1)).toBe(1);
    expect(instance.sample(0.5)).toBeCloseTo(0.5, 2);
    expect(instance.sample(0.25)).toBeLessThan(0.25);
    expect(instance.sample(0.75)).toBeGreaterThan(0.75);
  });

  it("drags bezier handles and emits commit once", () => {
    const onCommit = vi.fn();
    const instance = editor({ mode: "bezier", bezier: [0.33, 0, 0.67, 1], onCommit });

    // 手柄 1 在 (x1, y1) = (0.33, 0) → 画布 (10 + 0.33*180, 190)
    pointer(instance.plot, "pointerdown", { clientX: 10 + 0.33 * 180, clientY: 190 });
    pointer(instance.plot, "pointermove", { clientX: 10 + 0.5 * 180, clientY: 10 + 0.5 * 180 });
    pointer(instance.plot, "pointerup", {});

    const [x1, y1] = instance.getBezier();
    expect(x1).toBeCloseTo(0.5, 1);
    expect(y1).toBeCloseTo(0.5, 1);
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it("keeps bezier handles inside 0..1 unless overshoot is allowed", () => {
    const clamped = editor({ mode: "bezier" });
    pointer(clamped.plot, "pointerdown", { clientX: 10, clientY: 190 });
    pointer(clamped.plot, "pointermove", { clientX: 10, clientY: -100 });
    pointer(clamped.plot, "pointerup", {});
    expect(clamped.getBezier()[1]).toBeLessThanOrEqual(1);

    const overshoot = editor({ mode: "bezier", allowOvershoot: true });
    const start = handlePosition(overshoot, 0);
    pointer(overshoot.plot, "pointerdown", { clientX: start.x, clientY: start.y });
    pointer(overshoot.plot, "pointermove", { clientX: start.x, clientY: -100 });
    pointer(overshoot.plot, "pointerup", {});
    expect(overshoot.getBezier()[1]).toBeGreaterThan(1);
  });

  it("toggles overshoot at runtime and clamps existing handles", () => {
    const instance = editor({ mode: "bezier", allowOvershoot: true, bezier: [0.34, 1.56, 0.64, 1] });
    expect(instance.getBezier()[1]).toBeCloseTo(1.56, 5);

    instance.setAllowOvershoot(false);
    expect(instance.getBezier()[1]).toBe(1);

    instance.setAllowOvershoot(true);
    instance.setBezier([0.34, 1.7, 0.64, 1]);
    expect(instance.getBezier()[1]).toBeCloseTo(1.7, 5);
  });

  it("keeps overshoot handles inside the plot area", () => {
    const instance = editor({ mode: "bezier", allowOvershoot: true, bezier: [0.34, 1.7, 0.64, 1] });

    for (const index of [0, 1]) {
      const { y } = handlePosition(instance, index);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(SIZE);
    }
  });

  it("evaluates cubic-bezier like CSS", () => {
    // 与 CSS cubic-bezier(0.42, 0, 0.58, 1)（ease-in-out）的公开参考值对照
    expect(bezierEasing([0.42, 0, 0.58, 1], 0.25)).toBeCloseTo(0.129, 2);
    expect(bezierEasing([0.42, 0, 0.58, 1], 0.5)).toBeCloseTo(0.5, 3);
    expect(bezierEasing([0.42, 0, 0.58, 1], 0.75)).toBeCloseTo(0.871, 2);
    expect(bezierEasing([0, 0, 1, 1], 0.3)).toBeCloseTo(0.3, 4);
  });

  it("respects maxPoints and reports the point count in the dataset", () => {
    const instance = editor({
      maxPoints: 3,
      points: [
        { x: 0, y: 0 },
        { x: 0.5, y: 0.5 },
        { x: 1, y: 1 }
      ]
    });

    pointer(instance.plot, "pointerdown", { clientX: 60, clientY: 100 });
    pointer(instance.plot, "pointerup", {});
    expect(instance.root.dataset.points).toBe("3");

    expect(instance.addPoint(0.25)).toBe(-1);
    expect(instance.removePoint(1)).toBe(true);
    expect(instance.root.dataset.points).toBe("2");
    expect(instance.removePoint(0)).toBe(false);
  });

  it("applies programmatic state without committing", () => {
    const onCommit = vi.fn();
    const onChange = vi.fn();
    const instance = editor({ onCommit, onChange });

    instance.setPoints([
      { x: 0, y: 0.2 },
      { x: 1, y: 0.8 }
    ]);
    instance.setHistogram([0, 0.5, 1]);
    instance.setState({ activeIndex: 1 });

    expect(instance.getPoints()[0].y).toBeCloseTo(0.2, 5);
    expect(instance.getActiveIndex()).toBe(1);
    expect(onChange).toHaveBeenCalled();
    expect(onCommit).not.toHaveBeenCalled();
    expect(instance.root.querySelector(".lg-curve-editor__histogram")?.getAttribute("d")).toContain("M");
  });

  it("resets both modes to their identity shapes", () => {
    const instance = editor();

    instance.setPoints([
      { x: 0, y: 0.4 },
      { x: 0.5, y: 0.9 },
      { x: 1, y: 0.6 }
    ]);
    instance.reset();
    expect(instance.getPoints()).toEqual(IDENTITY_POINTS);

    instance.setMode("bezier");
    instance.setBezier([0.9, 0.1, 0.1, 0.9]);
    instance.reset();
    expect(instance.getBezier()).toEqual([0, 0, 1, 1]);
  });

  it("emits change / commit events alongside the callbacks", () => {
    const instance = editor();
    const onChange = vi.fn();
    const onCommit = vi.fn();
    instance.on("change", onChange);
    instance.on("commit", onCommit);

    pointer(instance.plot, "pointerdown", { clientX: 100, clientY: 100 });
    pointer(instance.plot, "pointermove", { clientX: 120, clientY: 80 });
    pointer(instance.plot, "pointerup", {});

    expect(onChange).toHaveBeenCalled();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit.mock.calls[0][0].points).toHaveLength(3);
  });

  it("renders nothing until it has a size, then paints on refresh", () => {
    const instance = new CurveEditor();
    expect(instance.plot.getAttribute("viewBox")).toBeNull();

    instance.appendTo(document.body);
    stubRect(instance.root, 160, 120);
    instance.refresh();

    expect(instance.plot.getAttribute("viewBox")).toBe("0 0 160 120");
    instance.destroy();
    instance.root.remove();
  });
});
