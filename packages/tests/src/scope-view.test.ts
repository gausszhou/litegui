import { beforeEach, describe, expect, it, vi } from "vitest";
import { ScopeView } from "@gausszhou/litegui-components";

interface MockContext {
  fillRect: ReturnType<typeof vi.fn>;
  strokeRect: ReturnType<typeof vi.fn>;
  clearRect: ReturnType<typeof vi.fn>;
  beginPath: ReturnType<typeof vi.fn>;
  moveTo: ReturnType<typeof vi.fn>;
  lineTo: ReturnType<typeof vi.fn>;
  arc: ReturnType<typeof vi.fn>;
  stroke: ReturnType<typeof vi.fn>;
  fill: ReturnType<typeof vi.fn>;
  save: ReturnType<typeof vi.fn>;
  restore: ReturnType<typeof vi.fn>;
  closePath: ReturnType<typeof vi.fn>;
  setTransform: ReturnType<typeof vi.fn>;
  getImageData: ReturnType<typeof vi.fn>;
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  globalCompositeOperation: string;
}

function makeSource(width = 8, height = 8): { canvas: HTMLCanvasElement; data: Uint8ClampedArray } {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < data.length; index += 4) {
    data[index] = index % 255;
    data[index + 1] = (index * 3) % 255;
    data[index + 2] = (index * 7) % 255;
    data[index + 3] = 255;
  }
  return { canvas, data };
}

describe("ScopeView", () => {
  let context: MockContext;
  let source: { canvas: HTMLCanvasElement; data: Uint8ClampedArray };

  beforeEach(() => {
    document.body.innerHTML = "";
    context = {
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      arc: vi.fn(),
      stroke: vi.fn(),
      fill: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      closePath: vi.fn(),
      setTransform: vi.fn(),
      getImageData: vi.fn(() => ({ data: source.data, width: 24, height: 24 })),
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      globalCompositeOperation: "source-over"
    };
    source = makeSource(24, 24);
    HTMLCanvasElement.prototype.getContext = vi.fn(() => context) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  });

  it("draws the waveform trace from the source pixels", () => {
    const onDraw = vi.fn();
    const scope = new ScopeView({ mode: "waveform", source: source.canvas, pixelStep: 1, onDraw });
    scope.appendTo(document.body);

    expect(scope.canvas.width).toBeGreaterThan(0);
    expect(scope.canvas.height).toBeGreaterThan(0);
    expect(context.setTransform).toHaveBeenCalled();
    // 波形按像素采样绘制，至少有一次 fillRect 落在网格之外
    expect(context.fillRect.mock.calls.length).toBeGreaterThan(64);
    expect(onDraw).toHaveBeenCalled();
    expect(scope.root.querySelector(".lg-scope__canvas")).toBe(scope.canvas);
    scope.destroy();
  });

  it("switches modes and redraws with the matching geometry", () => {
    const scope = new ScopeView({ source: source.canvas }).appendTo(document.body);
    context.arc.mockClear();
    context.fill.mockClear();

    scope.setMode("vectorscope");
    expect(context.arc).toHaveBeenCalledTimes(2);

    scope.setMode("histogram");
    expect(context.fill).toHaveBeenCalled();
    expect(scope.mode).toBe("histogram");
    scope.destroy();
  });

  it("supports ImageData, clears the source and emits draw", () => {
    const image = { data: source.data, width: 24, height: 24 } as ImageData;
    const onDraw = vi.fn();
    const scope = new ScopeView({ mode: "histogram", source: image, rgb: false, onDraw });
    scope.appendTo(document.body);
    expect(scope.source).toBe(image);
    expect(onDraw).toHaveBeenCalled();

    scope.setSource(null);
    expect(scope.source).toBeNull();
    scope.destroy();
  });

  it("renders the label and removes itself on destroy", () => {
    const scope = new ScopeView({ label: "Waveform", mode: "waveform" }).appendTo(document.body);
    expect(scope.root.querySelector(".lg-scope__label")?.textContent).toBe("Waveform");
    expect(document.body.contains(scope.root)).toBe(true);
    scope.destroy();
    expect(document.body.contains(scope.root)).toBe(false);
  });
});
