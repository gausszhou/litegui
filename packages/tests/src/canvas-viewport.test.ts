import { describe, expect, it, vi } from "vitest";
import { CanvasViewport } from "@gausszhou/litegui-components";

function stubRect(element: HTMLElement, width: number, height: number): void {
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

/** 建一个 400×400 视口，内容 1000×500。 */
function viewport(options: ConstructorParameters<typeof CanvasViewport>[0] = {}): CanvasViewport {
  const instance = new CanvasViewport({ width: 1000, height: 500, ...options });
  stubRect(instance.root, 400, 400);
  instance.setViewportSize(400, 400);
  return instance;
}

function pointer(target: Element | Window, type: string, init: MouseEventInit): MouseEvent {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

describe("CanvasViewport", () => {
  it("builds backdrop / stage / overlays and exposes the background kind", () => {
    const instance = new CanvasViewport({ background: "checker", label: "画布", className: "app-viewport" });

    expect(instance.root.classList.contains("lg-canvas-viewport")).toBe(true);
    expect(instance.root.classList.contains("app-viewport")).toBe(true);
    expect(instance.root.dataset.background).toBe("checker");
    expect(instance.root.getAttribute("aria-label")).toBe("画布");
    expect(instance.root.querySelector(".lg-canvas-viewport__backdrop")).toBe(instance.backdrop);
    expect(instance.root.querySelector(".lg-canvas-viewport__stage")).toBe(instance.stage);
    expect(instance.root.querySelector(".lg-canvas-viewport__overlays")).toBe(instance.overlays);
  });

  it("fits content into the viewport with padding and centers it", () => {
    const instance = viewport({ fitPadding: 24, initialView: "fit" });

    // (400 - 48) / 1000 = 0.352 比 (400 - 48) / 500 = 0.704 更紧
    expect(instance.getZoom()).toBeCloseTo(0.352, 5);
    expect(instance.getPan()).toEqual({ x: 0, y: 0 });
    expect(instance.isFitted()).toBe(true);
    expect(instance.stage.style.width).toBe("1000px");
    expect(instance.stage.style.height).toBe("500px");
  });

  it("keeps the content point under the anchor fixed while zooming", () => {
    const instance = viewport();
    const anchor = { x: 100, y: 120 };
    const before = instance.screenToContent(anchor);

    instance.setZoom(2, { anchor });

    expect(instance.getZoom()).toBe(2);
    const after = instance.screenToContent(anchor);
    expect(after.x).toBeCloseTo(before.x, 5);
    expect(after.y).toBeCloseTo(before.y, 5);
  });

  it("clamps zoom to min/max", () => {
    const instance = viewport({ minZoom: 0.5, maxZoom: 4 });

    instance.setZoom(100);
    expect(instance.getZoom()).toBe(4);
    instance.setZoom(0.01);
    expect(instance.getZoom()).toBe(0.5);
  });

  it("zooms at the wheel cursor", () => {
    const instance = viewport();
    const onZoom = vi.fn();
    instance.on("zoom", onZoom);

    const before = instance.screenToContent({ x: 100, y: 60 });
    instance.root.dispatchEvent(
      new WheelEvent("wheel", { deltaY: -100, clientX: 100, clientY: 60, bubbles: true, cancelable: true })
    );

    expect(instance.getZoom()).toBeCloseTo(1.15, 5);
    expect(onZoom).toHaveBeenCalledOnce();
    // 光标下的内容点保持不动
    const after = instance.screenToContent({ x: 100, y: 60 });
    expect(after.x).toBeCloseTo(before.x, 5);
    expect(after.y).toBeCloseTo(before.y, 5);
  });

  it("pans with the middle button drag", () => {
    const instance = viewport();
    const onPan = vi.fn();
    instance.on("pan", onPan);

    pointer(instance.root, "pointerdown", { button: 1, clientX: 100, clientY: 100 });
    pointer(window, "pointermove", { clientX: 130, clientY: 90 });
    pointer(window, "pointerup", {});

    expect(instance.getPan()).toEqual({ x: 30, y: -10 });
    expect(onPan).toHaveBeenCalled();
    expect(instance.root.classList.contains("lg-canvas-viewport--panning")).toBe(false);
  });

  it("pans with a left drag but leaves interactive content alone", () => {
    const instance = viewport();
    const button = document.createElement("button");
    instance.setContent(button);
    stubRect(button, 40, 20);

    pointer(button, "pointerdown", { button: 0, clientX: 10, clientY: 10 });
    pointer(window, "pointermove", { clientX: 60, clientY: 10 });
    pointer(window, "pointerup", {});
    expect(instance.getPan()).toEqual({ x: 0, y: 0 });

    pointer(instance.stage, "pointerdown", { button: 0, clientX: 10, clientY: 10 });
    pointer(window, "pointermove", { clientX: 60, clientY: 30 });
    pointer(window, "pointerup", {});
    expect(instance.getPan()).toEqual({ x: 50, y: 20 });
  });

  it("suppresses the click that ends a drag", () => {
    const instance = viewport();
    const onContentClick = vi.fn();
    instance.stage.addEventListener("click", onContentClick);

    pointer(instance.stage, "pointerdown", { button: 0, clientX: 10, clientY: 10 });
    pointer(window, "pointermove", { clientX: 80, clientY: 10 });
    pointer(window, "pointerup", {});
    pointer(instance.stage, "click", { button: 0, clientX: 80, clientY: 10 });

    expect(onContentClick).not.toHaveBeenCalled();
  });

  it("honours custom pan buttons and canStartPan policy", () => {
    const instance = viewport({ panButtons: [1, 2] });

    pointer(instance.root, "pointerdown", { button: 2, clientX: 0, clientY: 0 });
    pointer(window, "pointermove", { clientX: 20, clientY: 10 });
    pointer(window, "pointerup", {});
    expect(instance.getPan()).toEqual({ x: 20, y: 10 });

    const gated = new CanvasViewport({
      width: 400,
      height: 400,
      panButtons: [1],
      canStartPan: (event, self) => event.button === 0 && self.getZoom() > 1
    });
    stubRect(gated.root, 400, 400);
    gated.setViewportSize(400, 400);

    pointer(gated.stage, "pointerdown", { button: 0, clientX: 10, clientY: 10 });
    pointer(window, "pointermove", { clientX: 60, clientY: 10 });
    pointer(window, "pointerup", {});
    expect(gated.getPan()).toEqual({ x: 0, y: 0 });

    gated.setZoom(2);
    pointer(gated.stage, "pointerdown", { button: 0, clientX: 10, clientY: 10 });
    pointer(window, "pointermove", { clientX: 60, clientY: 10 });
    pointer(window, "pointerup", {});
    expect(gated.getPan()).toEqual({ x: 50, y: 0 });
  });

  it("keeps the fitted mode when fit runs before the viewport has size", () => {
    const instance = new CanvasViewport({ width: 1000, height: 500, initialView: "fit" });
    expect(instance.isFitted()).toBe(true);

    instance.fit();
    expect(instance.isFitted()).toBe(true);
    expect(instance.getZoom()).toBe(1);

    stubRect(instance.root, 400, 400);
    instance.setViewportSize(400, 400);

    expect(instance.getZoom()).toBeCloseTo(0.352, 5);
    expect(instance.isFitted()).toBe(true);
  });

  it("keeps an explicit content size across fits", () => {
    const canvas = document.createElement("canvas");
    const instance = new CanvasViewport({ content: canvas });
    stubRect(instance.root, 400, 400);
    instance.setContentSize(1000, 500);

    // 舞台缩放后内容元素的 rect 会跟着缩放，显式尺寸不该被它覆盖
    stubRect(canvas, 200, 100);
    instance.setViewportSize(400, 400);
    instance.fit();

    expect(instance.getContentSize()).toEqual({ width: 1000, height: 500 });
    expect(instance.getZoom()).toBeCloseTo(0.352, 5);
  });

  it("narrows the zoom range on demand", () => {
    const instance = viewport();
    instance.setZoom(4);

    instance.setZoomRange(0.5, 2);

    expect(instance.getZoom()).toBe(2);
    instance.setZoom(0.1);
    expect(instance.getZoom()).toBe(0.5);
  });

  it("toggles between fit and 100% on double click", () => {
    const instance = viewport({ fitPadding: 0, initialView: "fit" });
    expect(instance.getZoom()).toBeCloseTo(0.4, 5);

    pointer(instance.root, "dblclick", {});
    expect(instance.getZoom()).toBe(1);

    pointer(instance.root, "dblclick", {});
    expect(instance.getZoom()).toBeCloseTo(0.4, 5);
    expect(instance.isFitted()).toBe(true);
  });

  it("handles keyboard zoom shortcuts", () => {
    const instance = viewport();

    instance.root.dispatchEvent(new KeyboardEvent("keydown", { key: "+", bubbles: true, cancelable: true }));
    expect(instance.getZoom()).toBeCloseTo(1.15, 5);

    instance.root.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true, cancelable: true }));
    expect(instance.getZoom()).toBe(1);

    instance.root.dispatchEvent(new KeyboardEvent("keydown", { key: "0", bubbles: true, cancelable: true }));
    expect(instance.getZoom()).toBeCloseTo(0.352, 5);
  });

  it("keeps refitting after the viewport resizes while fitted", () => {
    const instance = viewport({ fitPadding: 0, initialView: "fit" });
    expect(instance.getZoom()).toBeCloseTo(0.4, 5);

    stubRect(instance.root, 800, 800);
    instance.setViewportSize(800, 800);

    expect(instance.getZoom()).toBeCloseTo(0.8, 5);
    expect(instance.getPan()).toEqual({ x: 0, y: 0 });
  });

  it("refits when the content changes while fitted", () => {
    const instance = viewport({ fitPadding: 0, initialView: "fit" });
    expect(instance.getZoom()).toBeCloseTo(0.4, 5);

    instance.setContentSize(200, 200);

    expect(instance.getZoom()).toBeCloseTo(2, 5);
    expect(instance.isFitted()).toBe(true);
  });

  it("round-trips screen and content coordinates", () => {
    const instance = viewport();
    instance.setZoom(2);
    instance.setPan({ x: 20, y: -15 });

    const contentPoint = { x: 321, y: 123 };
    const screen = instance.contentToScreen(contentPoint);
    const back = instance.screenToContent(screen);

    expect(back.x).toBeCloseTo(contentPoint.x, 5);
    expect(back.y).toBeCloseTo(contentPoint.y, 5);
  });

  it("measures the content element and honours explicit sizes", () => {
    const canvas = document.createElement("canvas");
    stubRect(canvas, 320, 200);

    const measured = new CanvasViewport();
    measured.setContent(canvas);
    expect(measured.getContentSize()).toEqual({ width: 320, height: 200 });

    measured.setContentSize(64, 64);
    expect(measured.getContentSize()).toEqual({ width: 64, height: 64 });

    const explicit = new CanvasViewport({ width: 10, height: 20, content: canvas });
    expect(explicit.getContentSize()).toEqual({ width: 10, height: 20 });
  });

  it("emits resize and view payloads", () => {
    const instance = viewport();
    const onResize = vi.fn();
    const onView = vi.fn();
    instance.on("resize", onResize);
    instance.on("view", onView);

    instance.setViewportSize(640, 480);
    instance.setZoom(1.5);

    expect(onResize).toHaveBeenCalledWith({ width: 640, height: 480 });
    const state = onView.mock.calls.at(-1)?.[0];
    expect(state).toMatchObject({ zoom: 1.5, viewportWidth: 640, viewportHeight: 480 });
  });

  it("restores a captured state", () => {
    const instance = viewport();
    instance.setZoom(2.5);
    instance.setPan({ x: 12, y: -8 });
    const state = instance.getState();

    instance.reset();
    instance.setState(state);

    expect(instance.getZoom()).toBeCloseTo(2.5, 5);
    expect(instance.getPan()).toEqual({ x: 12, y: -8 });
  });

  it("places overlays in screen or content space", () => {
    const instance = viewport();
    const badge = document.createElement("div");
    const marker = document.createElement("div");

    instance.addOverlay(badge).addOverlay(marker, "content");

    expect(badge.parentElement).toBe(instance.overlays);
    expect(marker.parentElement).toBe(instance.stage);
    instance.removeOverlay(badge);
    expect(badge.parentElement).toBeNull();
  });

  it("detaches listeners on destroy", () => {
    const instance = viewport();
    document.body.appendChild(instance.root);

    instance.destroy();

    expect(document.body.contains(instance.root)).toBe(false);
    pointer(window, "pointermove", { clientX: 50, clientY: 50 });
    expect(instance.getPan()).toEqual({ x: 0, y: 0 });
  });
});
