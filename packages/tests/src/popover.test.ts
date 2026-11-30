import { describe, expect, it, vi } from "vitest";
import { Popover } from "@gausszhou/litegui-components";

function anchor(): HTMLElement {
  const button = document.createElement("button");
  button.textContent = "open";
  document.body.appendChild(button);
  return button;
}

describe("Popover", () => {
  it("opens anchored to an element and closes again", () => {
    const trigger = anchor();
    const popover = new Popover({ anchor: trigger, content: "<p>hello</p>" });

    popover.open();
    expect(popover.isOpen).toBe(true);
    expect(popover.root.parentElement).toBe(document.body);
    expect(popover.root.classList.contains("lg-popover--open")).toBe(true);
    expect(popover.contentElement.innerHTML).toContain("hello");
    expect(popover.root.style.left).toMatch(/px$/);
    expect(popover.root.style.top).toMatch(/px$/);

    popover.close();
    expect(popover.isOpen).toBe(false);
    expect(popover.root.classList.contains("lg-popover--open")).toBe(false);
    expect(popover.root.style.display).toBe("none");
  });

  it("toggles and accepts point anchors", () => {
    const popover = new Popover({ content: "x" });
    popover.toggle({ x: 40, y: 50 });
    expect(popover.isOpen).toBe(true);
    popover.toggle();
    expect(popover.isOpen).toBe(false);
  });

  it("closes on outside pointerdown", () => {
    const popover = new Popover({ anchor: anchor(), content: "menu" });
    popover.open();

    document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    expect(popover.isOpen).toBe(false);
  });

  it("keeps open when the anchor or content is clicked", () => {
    const trigger = anchor();
    const popover = new Popover({ anchor: trigger, content: "menu" });
    popover.open();

    popover.contentElement.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    expect(popover.isOpen).toBe(true);

    trigger.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    expect(popover.isOpen).toBe(true);
  });

  it("closes on Escape", () => {
    const popover = new Popover({ anchor: anchor(), content: "menu" });
    popover.open();

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(popover.isOpen).toBe(false);
  });

  it("can disable outside and escape closing", () => {
    const popover = new Popover({ anchor: anchor(), content: "menu", closeOnOutside: false, closeOnEscape: false });
    popover.open();

    document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    expect(popover.isOpen).toBe(true);
    popover.close();
  });

  it("replaces content and emits lifecycle events", () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const popover = new Popover({ anchor: anchor(), onOpen, onClose });
    const events: string[] = [];
    popover.on("open", () => events.push("open"));
    popover.on("close", reason => events.push(`close:${reason}`));

    popover.open();
    popover.setContent("<span>new</span>");
    expect(popover.contentElement.textContent).toBe("new");
    popover.close("escape");

    expect(onOpen).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
    expect(events).toEqual(["open", "close:escape"]);
  });

  it("supports declarative content and sizing options", () => {
    const content = document.createElement("div");
    content.textContent = "panel";
    const popover = new Popover({ anchor: anchor(), content, width: 240, minWidth: 160, id: "pop", className: "custom" });

    popover.open();
    expect(popover.root.id).toBe("pop");
    expect(popover.root.className).toContain("custom");
    expect(popover.root.style.width).toBe("240px");
    expect(popover.root.style.minWidth).toBe("160px");
    expect(popover.contentElement.firstElementChild).toBe(content);
    popover.close();
  });
});