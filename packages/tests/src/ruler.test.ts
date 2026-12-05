import { describe, expect, it, vi } from "vitest";
import { Ruler, formatRulerValue, type RulerSeekPayload } from "@gausszhou/litegui-components";

function stubRect(element: HTMLElement, width: number, height: number, left = 0, top = 0): void {
  element.getBoundingClientRect = () =>
    ({
      width,
      height,
      top,
      left,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({})
    }) as DOMRect;
}

function pointer(target: Element, type: string, init: MouseEventInit): MouseEvent {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

function majorLabels(ruler: Ruler): string[] {
  return Array.from(ruler.band.querySelectorAll(".lg-ruler__label")).map(label => label.textContent ?? "");
}

describe("Ruler", () => {
  it("builds the root, layers and slider semantics", () => {
    const ruler = new Ruler({ length: 400, thickness: 24, label: "时间", className: "app-ruler" });

    expect(ruler.root.classList.contains("lg-ruler")).toBe(true);
    expect(ruler.root.classList.contains("lg-ruler--horizontal")).toBe(true);
    expect(ruler.root.classList.contains("app-ruler")).toBe(true);
    expect(ruler.root.getAttribute("role")).toBe("slider");
    expect(ruler.root.getAttribute("aria-orientation")).toBe("horizontal");
    expect(ruler.root.getAttribute("aria-label")).toBe("时间");
    expect(ruler.root.tabIndex).toBe(0);
    expect(ruler.root.style.getPropertyValue("--lg-ruler-thickness")).toBe("24px");
    expect(ruler.band.className).toBe("lg-ruler__band");
    expect(ruler.rangesLayer.className).toBe("lg-ruler__ranges");
    expect(ruler.markerEl.hidden).toBe(true);
  });

  it("picks nice tick steps and renders major labels", () => {
    const ruler = new Ruler({ length: 400, zoom: 1, minLabelGap: 56 });

    // 56px 一格的约束下主刻度取 100、次刻度 20
    expect(ruler.band.querySelectorAll(".lg-ruler__tick")).toHaveLength(21);
    expect(ruler.band.querySelectorAll(".lg-ruler__tick--major")).toHaveLength(5);
    expect(majorLabels(ruler)).toEqual(["0", "100", "200", "300", "400"]);
    expect(ruler.band.querySelector<HTMLElement>(".lg-ruler__tick")!.style.left).toBe("0px");
    expect(ruler.root.getAttribute("aria-valuemin")).toBe("0");
    expect(ruler.root.getAttribute("aria-valuemax")).toBe("400");
  });

  it("adapts ticks to zoom and offset", () => {
    // 400px / 4 = 100 单位，主刻度 20、次刻度 5
    const ruler = new Ruler({ length: 400, zoom: 4, minLabelGap: 56 });
    expect(ruler.band.querySelectorAll(".lg-ruler__tick")).toHaveLength(21);
    expect(ruler.band.querySelectorAll(".lg-ruler__tick--major")).toHaveLength(6);

    ruler.setOffset(100);
    expect(ruler.band.querySelector<HTMLElement>(".lg-ruler__tick")!.dataset.value).toBe("100");
    expect(ruler.band.querySelector<HTMLElement>(".lg-ruler__tick")!.style.left).toBe("0px");
    expect(majorLabels(ruler)[0]).toBe("100");
    expect(ruler.root.getAttribute("aria-valuemin")).toBe("100");
  });

  it("converts between pixels and unit values", () => {
    const ruler = new Ruler({ length: 400, zoom: 2, offset: 50 });

    expect(ruler.valueToPixel(60)).toBe(20);
    expect(ruler.pixelToValue(20)).toBe(60);
    expect(ruler.pixelToValue(0)).toBe(50);
  });

  it("shows the marker and emits markerchange", () => {
    const changes: Array<number | null> = [];
    const callback = vi.fn();
    const ruler = new Ruler({
      length: 400,
      marker: 40,
      onMarkerChange: value => callback(value)
    });
    ruler.on("markerchange", payload => changes.push((payload as { value: number | null }).value));

    expect(ruler.markerEl.hidden).toBe(false);
    expect(ruler.markerEl.style.left).toBe("40px");
    expect(ruler.markerEl.querySelector(".lg-ruler__marker-label")!.textContent).toBe("40");
    expect(ruler.root.getAttribute("aria-valuenow")).toBe("40");

    ruler.setMarker(120);
    expect(changes.at(-1)).toBe(120);
    expect(callback).toHaveBeenLastCalledWith(120);
    expect(ruler.markerEl.style.left).toBe("120px");

    ruler.setMarker(null, { silent: true });
    expect(changes.at(-1)).toBe(120);
    expect(ruler.markerEl.hidden).toBe(true);
  });

  it("seeks on pointer click and drag", () => {
    const ruler = new Ruler({ length: 400 });
    stubRect(ruler.root, 400, 22);
    const seeks: RulerSeekPayload[] = [];
    ruler.on("seek", payload => seeks.push(payload as RulerSeekPayload));

    pointer(ruler.root, "pointerdown", { clientX: 120, button: 0 });
    expect(seeks.at(-1)).toEqual({ value: 120, source: "pointer" });
    expect(ruler.marker).toBe(120);

    pointer(ruler.root, "pointermove", { clientX: 260, button: 0 });
    expect(seeks.at(-1)).toEqual({ value: 260, source: "pointer" });
    pointer(ruler.root, "pointermove", { clientX: 300, button: 0 });
    expect(seeks.at(-1)).toEqual({ value: 300, source: "pointer" });

    pointer(ruler.root, "pointerup", { clientX: 300, button: 0 });
    pointer(ruler.root, "pointermove", { clientX: 320, button: 0 });
    expect(seeks.at(-1)!.value).toBe(300);
  });

  it("snaps and clamps seek values", () => {
    const ruler = new Ruler({ length: 400, zoom: 2, snap: 10 });
    stubRect(ruler.root, 400, 22);
    const seeks: RulerSeekPayload[] = [];
    ruler.on("seek", payload => seeks.push(payload as RulerSeekPayload));

    pointer(ruler.root, "pointerdown", { clientX: 100, button: 0 });
    // 100px / 2 = 50 → 吸附到 50
    expect(seeks.at(-1)!.value).toBe(50);

    pointer(ruler.root, "pointerdown", { clientX: 204, button: 0 });
    expect(seeks.at(-1)!.value).toBe(100);

    pointer(ruler.root, "pointerdown", { clientX: 900, button: 0 });
    expect(seeks.at(-1)!.value).toBe(200);
  });

  it("supports keyboard stepping, shift and Home/End", () => {
    const ruler = new Ruler({ length: 400, snap: 10 });
    stubRect(ruler.root, 400, 22);
    const seeks: RulerSeekPayload[] = [];
    ruler.on("seek", payload => seeks.push(payload as RulerSeekPayload));

    ruler.root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    expect(seeks.at(-1)).toEqual({ value: 10, source: "keyboard" });
    ruler.root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", shiftKey: true }));
    expect(seeks.at(-1)!.value).toBe(110);
    ruler.root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
    expect(seeks.at(-1)!.value).toBe(100);
    ruler.root.dispatchEvent(new KeyboardEvent("keydown", { key: "End" }));
    expect(seeks.at(-1)!.value).toBe(400);
    ruler.root.dispatchEvent(new KeyboardEvent("keydown", { key: "Home" }));
    expect(seeks.at(-1)!.value).toBe(0);
  });

  it("renders ranges, clamps them and keeps the custom class", () => {
    const ruler = new Ruler({ length: 200, zoom: 1 });
    ruler.setRanges([
      { start: 10, end: 60, label: "镜头 A" },
      { start: 80, end: 500, className: "app-range", color: "#ffffff", label: "字幕" }
    ]);

    const ranges = ruler.rangesLayer.querySelectorAll<HTMLElement>(".lg-ruler__range");
    expect(ranges).toHaveLength(2);
    expect(ranges[0].style.left).toBe("10px");
    expect(ranges[0].style.width).toBe("50px");
    expect(ranges[0].title).toBe("镜头 A");
    expect(ranges[1].classList.contains("app-range")).toBe(true);
    expect(ranges[1].style.left).toBe("80px");
    expect(ranges[1].style.width).toBe("120px");
    expect(ruler.ranges).toHaveLength(2);
  });

  it("renders vertical rulers on the top axis", () => {
    const ruler = new Ruler({ orientation: "vertical", length: 300, zoom: 1, unit: "cm" });

    expect(ruler.root.classList.contains("lg-ruler--vertical")).toBe(true);
    expect(ruler.root.getAttribute("aria-orientation")).toBe("vertical");
    expect(ruler.band.querySelector<HTMLElement>(".lg-ruler__tick")!.style.top).toBe("0px");
    expect(ruler.root.style.getPropertyValue("--lg-ruler-thickness")).toBe("24px");
  });

  it("formats values per unit", () => {
    expect(formatRulerValue(12.4, "px")).toBe("12");
    expect(formatRulerValue(1, "cm")).toBe("1");
    expect(formatRulerValue(1.5, "cm")).toBe("1.5");
    expect(formatRulerValue(1.234, "in")).toBe("1.2");
    expect(formatRulerValue(0.25, "mm")).toBe("0.25");
    expect(formatRulerValue(Number.NaN, "mm")).toBe("");
  });

  it("setUnit / setLength / setZoom re-render in place", () => {
    const ruler = new Ruler({ length: 400, zoom: 1 });

    ruler.setUnit("cm");
    expect(ruler.unit).toBe("cm");
    expect(majorLabels(ruler)[1]).toBe("100");

    ruler.setLength(200);
    expect(ruler.length).toBe(200);
    expect(ruler.root.getAttribute("aria-valuemax")).toBe("200");
    expect(ruler.band.querySelectorAll(".lg-ruler__tick")).toHaveLength(11);

    ruler.setZoom(0);
    expect(ruler.zoom).toBe(1);
  });

  it("batches zoom / offset / ranges through setView", () => {
    const ruler = new Ruler({ length: 400, zoom: 1 });
    ruler.setView({
      zoom: 2,
      offset: 50,
      ranges: [{ start: 60, end: 90, color: "#123456" }]
    });

    expect(ruler.zoom).toBe(2);
    expect(ruler.offset).toBe(50);
    expect(ruler.ranges).toHaveLength(1);
    expect(ruler.root.getAttribute("aria-valuemin")).toBe("50");
    // 400px / 2 = 200 单位（50–250），主刻度 50、次刻度 10
    expect(ruler.band.querySelectorAll(".lg-ruler__tick")).toHaveLength(21);
    expect(ruler.rangesLayer.querySelector<HTMLElement>(".lg-ruler__range")!.style.left).toBe("20px");

    ruler.setView({ zoom: 0, offset: Number.NaN });
    expect(ruler.zoom).toBe(2);
    expect(ruler.offset).toBe(50);
  });

  it("falls back to a measured length when none is given", () => {
    const ruler = new Ruler();
    expect(ruler.root.getAttribute("aria-valuemax")).toBe("600");
  });

  it("removes the root on destroy", () => {
    const ruler = new Ruler({ length: 200 });
    document.body.appendChild(ruler.root);
    expect(document.body.contains(ruler.root)).toBe(true);
    ruler.destroy();
    expect(document.body.contains(ruler.root)).toBe(false);
  });
});
