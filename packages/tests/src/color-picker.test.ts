import { describe, expect, it, vi } from "vitest";
import { ColorPicker, SwatchGrid, normalizeHex, openColorPicker } from "@gausszhou/litegui-components";

function anchor(): HTMLElement {
  const button = document.createElement("button");
  document.body.appendChild(button);
  return button;
}

describe("SwatchGrid", () => {
  it("renders swatches and selects on click", () => {
    const onSelect = vi.fn();
    const grid = new SwatchGrid({ colors: ["#000000", "#ffffff", { value: "#ff8800", title: "橙色" }], columns: 3, onSelect });

    expect(grid.root.querySelectorAll(".lg-swatch-grid__item")).toHaveLength(3);
    expect(grid.root.querySelectorAll<HTMLElement>(".lg-swatch-grid__item")[2].title).toBe("橙色");

    const emit = vi.fn();
    grid.on("select", emit);
    grid.root.querySelectorAll<HTMLButtonElement>(".lg-swatch-grid__item")[1].click();

    expect(onSelect).toHaveBeenCalledWith("#ffffff");
    expect(emit).toHaveBeenCalledWith({ color: "#ffffff" });
    expect(grid.selected).toBe("#ffffff");
    expect(grid.root.querySelectorAll(".lg-swatch-grid__item--selected")).toHaveLength(1);
  });

  it("updates colors and selection programmatically", () => {
    const grid = new SwatchGrid({ colors: ["#000000"] });
    grid.setColors(["#111111", "#222222"]);
    expect(grid.root.querySelectorAll(".lg-swatch-grid__item")).toHaveLength(2);

    grid.setSelected("#222222");
    expect(grid.root.querySelectorAll<HTMLElement>(".lg-swatch-grid__item--selected")[0].dataset.color).toBe("#222222");
    expect(grid.selected).toBe("#222222");
  });
});

describe("normalizeHex", () => {
  it("normalizes short and long hex values", () => {
    expect(normalizeHex("#abc")).toBe("#aabbcc");
    expect(normalizeHex("#ABCDEF")).toBe("#abcdef");
    expect(normalizeHex("not-a-color")).toBe("#000000");
    expect(normalizeHex(undefined)).toBe("#000000");
  });
});

describe("ColorPicker", () => {
  it("renders default palettes and opens anchored", () => {
    const picker = new ColorPicker({ value: "#ff8800" });
    picker.open(anchor());

    expect(picker.isOpen).toBe(true);
    expect(picker.value).toBe("#ff8800");
    expect(picker.root.querySelector(".lg-color-picker__hex")).toHaveProperty("value", "#ff8800");
    expect(picker.root.querySelectorAll(".lg-color-picker__section").length).toBeGreaterThanOrEqual(2);
    expect(picker.root.querySelectorAll(".lg-swatch-grid__item").length).toBeGreaterThan(10);
    picker.close();
    expect(picker.isOpen).toBe(false);
  });

  it("commits and closes when a swatch is picked", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    const picker = new ColorPicker({ value: "#000000", onChange, onCommit });
    picker.open(anchor());

    const target = [...picker.root.querySelectorAll<HTMLElement>(".lg-swatch-grid__item")].find(
      item => item.dataset.color === "#e74c3c"
    )!;
    target.click();

    expect(picker.value).toBe("#e74c3c");
    expect(onCommit).toHaveBeenCalledWith("#e74c3c");
    expect(onChange).toHaveBeenCalledWith("#e74c3c", { live: false });
    expect(picker.isOpen).toBe(false);
  });

  it("keeps the popover open when closeOnPick is false", () => {
    const picker = new ColorPicker({ closeOnPick: false });
    picker.open(anchor());
    picker.root.querySelector<HTMLElement>(".lg-swatch-grid__item")!.click();
    expect(picker.isOpen).toBe(true);
    picker.close();
  });

  it("emits live changes while typing hex and commits on change", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    const picker = new ColorPicker({ onChange, onCommit });
    picker.open(anchor());
    const hex = picker.root.querySelector<HTMLInputElement>(".lg-color-picker__hex")!;

    hex.value = "#112233";
    hex.dispatchEvent(new Event("input"));
    expect(onChange).toHaveBeenLastCalledWith("#112233", { live: true });

    hex.dispatchEvent(new Event("change"));
    expect(onCommit).toHaveBeenCalledWith("#112233");
  });

  it("tracks recent colors across picks", () => {
    const picker = new ColorPicker({ closeOnPick: false });
    picker.open(anchor());

    const pick = (color: string) => {
      const item = [...picker.root.querySelectorAll<HTMLElement>(".lg-swatch-grid__item")].find(node => node.dataset.color === color)!;
      item.click();
    };
    pick("#2ecc71");
    const recent = picker.root.querySelector(".lg-color-picker__recent")!;
    expect(recent.hasAttribute("hidden")).toBe(false);
    expect(recent.querySelectorAll(".lg-swatch-grid__item")).toHaveLength(1);

    pick("#e74c3c");
    const colors = [...recent.querySelectorAll<HTMLElement>(".lg-swatch-grid__item")].map(item => item.dataset.color);
    expect(colors).toEqual(["#e74c3c", "#2ecc71"]);
  });

  it("sets values silently and emits on request", () => {
    const onChange = vi.fn();
    const picker = new ColorPicker({ onChange });

    picker.setValue("#123456");
    expect(picker.value).toBe("#123456");
    expect(onChange).not.toHaveBeenCalled();

    picker.setValue("#654321", { silent: false });
    expect(onChange).toHaveBeenCalledWith("#654321", { live: false });
  });

  it("can hide hex and native inputs", () => {
    const picker = new ColorPicker({ showHex: false, showNative: false });
    expect(picker.root.querySelector(".lg-color-picker__hex")).toBeNull();
    expect(picker.root.querySelector(".lg-color-picker__native")).toBeNull();
  });

  it("supports custom palettes", () => {
    const picker = new ColorPicker({ palettes: [{ title: "品牌", colors: ["#880000", "#008800"] }] });
    expect(picker.root.textContent).toContain("品牌");
    expect(picker.root.querySelectorAll(".lg-swatch-grid__item")).toHaveLength(2);
  });

  it("closes on Escape", () => {
    const picker = new ColorPicker();
    picker.open(anchor());
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(picker.isOpen).toBe(false);
  });

  it("emits open/close and exposes openColorPicker", () => {
    const picker = new ColorPicker();
    const open = vi.fn();
    const close = vi.fn();
    picker.on("open", open);
    picker.on("close", close);

    picker.open(anchor());
    picker.close();
    expect(open).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledWith("picker");

    const created = openColorPicker(anchor(), { value: "#abcdef" });
    expect(created.isOpen).toBe(true);
    expect(created.value).toBe("#abcdef");
    created.close();
  });
});