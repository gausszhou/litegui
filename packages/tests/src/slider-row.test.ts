import { describe, expect, it, vi } from "vitest";
import { SliderRow } from "@gausszhou/litegui-components";

describe("SliderRow", () => {
  it("renders label, range, number field and reset button", () => {
    const row = new SliderRow({ label: "不透明度", value: 40, min: 0, max: 100, unit: "%", defaultValue: 100 });

    expect(row.labelElement.textContent).toBe("不透明度");
    expect(row.range.getAttribute("aria-label")).toBe("不透明度");
    expect(row.range.value).toBe("40");
    expect(row.field!.input.value).toBe("40");
    expect(row.resetButton).toBeTruthy();
    expect(row.root.querySelector(".lg-slider-row__reset svg")).toBeTruthy();
  });

  it("syncs the slider into the field and emits live changes", () => {
    const changes: Array<{ value: number; live: boolean }> = [];
    const row = new SliderRow({
      label: "流量",
      value: 10,
      min: 0,
      max: 100,
      step: 1,
      onChange: (value, meta) => changes.push({ value, live: meta.live })
    });

    row.range.value = "55";
    row.range.dispatchEvent(new Event("input", { bubbles: true }));
    expect(row.value).toBe(55);
    expect(row.field!.input.value).toBe("55");
    expect(changes.at(-1)).toEqual({ value: 55, live: true });

    row.range.dispatchEvent(new Event("change", { bubbles: true }));
    expect(changes.at(-1)).toEqual({ value: 55, live: false });
  });

  it("syncs the number field back into the slider and commits", () => {
    const onCommit = vi.fn();
    const row = new SliderRow({ label: "尺寸", value: 20, min: 0, max: 100, step: 1, onCommit });

    row.field!.input.value = "70";
    row.field!.input.dispatchEvent(new Event("change", { bubbles: true }));

    expect(row.range.value).toBe("70");
    expect(row.value).toBe(70);
    expect(onCommit).toHaveBeenCalledWith(70);
  });

  it("resets to the default value", () => {
    const onReset = vi.fn();
    const row = new SliderRow({ label: "半径", value: 80, min: 0, max: 100, defaultValue: 25 });
    row.on("reset", onReset);

    row.reset();

    expect(row.value).toBe(25);
    expect(row.range.value).toBe("25");
    expect(onReset).toHaveBeenCalledWith(25);
  });

  it("clamps and snaps values to the step", () => {
    const row = new SliderRow({ label: "步进", value: 0, min: 0, max: 10, step: 2, precision: 0 });

    row.setValue(7);
    expect(row.value).toBe(8);
    row.setValue(-5);
    expect(row.value).toBe(0);
    row.setValue(50);
    expect(row.value).toBe(10);
  });

  it("updates range and disabled state", () => {
    const row = new SliderRow({ label: "混合", value: 50, min: 0, max: 100 });

    row.setRange(0, 200, 5);
    expect(row.range.max).toBe("200");
    expect(row.range.step).toBe("5");

    row.setDisabled(true);
    expect(row.range.disabled).toBe(true);
    expect(row.root.classList.contains("lg-slider-row--disabled")).toBe(true);

    row.range.value = "150";
    row.range.dispatchEvent(new Event("input", { bubbles: true }));
    expect(row.value).toBe(50);
  });

  it("can hide the number field", () => {
    const row = new SliderRow({ label: "无框", value: 10, showField: false });
    expect(row.field).toBeNull();
    expect(row.root.querySelector(".lg-number-field")).toBeNull();
  });
});