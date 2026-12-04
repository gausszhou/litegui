import { describe, expect, it, vi } from "vitest";
import { Container, NumberField } from "@gausszhou/litegui-components";

function keydown(input: HTMLInputElement, key: string, modifiers: Partial<KeyboardEvent> = {}) {
  input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers }));
}

describe("NumberField", () => {
  it("accepts value+options and formats with precision", () => {
    const field = new NumberField(12.6, { precision: 1, unit: "px", width: 80 });

    expect(field.value).toBe(12.6);
    expect(field.input.value).toBe("12.6");
    expect(field.unitElement!.textContent).toBe("px");
    expect(field.root.style.width).toBe("80px");
  });

  it("clamps setValue to the configured bounds", () => {
    const field = new NumberField({ value: 5, min: 0, max: 10 });

    field.setValue(20);
    expect(field.value).toBe(10);
    expect(field.input.value).toBe("10");

    field.setValue(-3);
    expect(field.value).toBe(0);
  });

  it("steps with arrow keys and multipliers", () => {
    const field = new NumberField({ value: 5, min: 0, max: 100, step: 1 });
    keydown(field.input, "ArrowUp");
    expect(field.value).toBe(6);

    keydown(field.input, "ArrowUp", { shiftKey: true });
    expect(field.value).toBe(16);

    keydown(field.input, "ArrowDown", { altKey: true });
    expect(field.value).toBeCloseTo(15.9);

    keydown(field.input, "ArrowDown");
    expect(field.value).toBeCloseTo(14.9);
  });

  it("commits typed values on Enter and blur", () => {
    const onCommit = vi.fn();
    const onChange = vi.fn();
    const field = new NumberField({ value: 1, min: 0, max: 10, onCommit, onChange });

    field.input.value = "3";
    keydown(field.input, "Enter");
    expect(field.value).toBe(3);
    expect(onCommit).toHaveBeenCalledWith(3);

    const second = new NumberField({ value: 2, onCommit: vi.fn() });
    second.input.value = "7";
    second.input.dispatchEvent(new Event("change"));
    expect(second.value).toBe(7);
  });

  it("reverts on Escape", () => {
    const field = new NumberField({ value: 4 });
    field.input.value = "9";
    keydown(field.input, "Escape");

    expect(field.value).toBe(4);
    expect(field.input.value).toBe("4");
  });

  it("scrubs on pointer drag and only commits on release", () => {
    const onCommit = vi.fn();
    const changes: Array<{ value: number; live: boolean }> = [];
    const field = new NumberField({
      value: 10,
      min: 0,
      max: 100,
      step: 1,
      onCommit,
      onChange: (value, meta) => changes.push({ value, live: meta.live })
    });

    field.input.dispatchEvent(new MouseEvent("pointerdown", { clientX: 100, button: 0, bubbles: true }));
    window.dispatchEvent(new MouseEvent("pointermove", { clientX: 106, bubbles: true }));
    expect(onCommit).not.toHaveBeenCalled();
    expect(field.value).toBe(13);
    expect(changes.at(-1)).toEqual({ value: 13, live: true });

    window.dispatchEvent(new MouseEvent("pointermove", { clientX: 120, bubbles: true }));
    expect(field.value).toBe(20);

    window.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    expect(onCommit).toHaveBeenCalledWith(20);
  });

  it("does not react when disabled", () => {
    const field = new NumberField({ value: 1, disabled: true });
    keydown(field.input, "ArrowUp");

    expect(field.value).toBe(1);
    expect(field.root.classList.contains("lg-number-field--disabled")).toBe(true);
  });

  it("updates bounds and disabled state", () => {
    const field = new NumberField({ value: 150 });
    field.setBounds(0, 100);
    expect(field.value).toBe(100);

    field.setDisabled(true);
    expect(field.input.disabled).toBe(true);
    field.setDisabled(false);
    expect(field.input.disabled).toBe(false);
  });

  it("ignores invalid input by keeping the previous value", () => {
    const field = new NumberField({ value: 8 });
    field.input.value = "abc";
    keydown(field.input, "Enter");
    expect(field.value).toBe(8);
  });

  it("writes the scrubbing state on the nearest container instead of body", () => {
    const field = new NumberField({ value: 0, step: 1 });
    const container = new Container();
    container.append(field.root);
    document.body.appendChild(container.root);

    field.input.dispatchEvent(new MouseEvent("pointerdown", { button: 0, clientX: 0, bubbles: true, cancelable: true }));
    window.dispatchEvent(new MouseEvent("pointermove", { clientX: 20, bubbles: true }));

    expect(container.root.getAttribute("data-lg-state")).toBe("number-drag");
    expect(document.body.classList.contains("lg-number-field-dragging")).toBe(false);

    window.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));

    expect(container.root.hasAttribute("data-lg-state")).toBe(false);
  });
});