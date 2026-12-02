import { afterEach, describe, expect, it, vi } from "vitest";
import { Modal, closeAllModals, closeTopModal, confirm, openModal, prompt } from "@gausszhou/litegui-components";

afterEach(() => {
  closeAllModals();
});

describe("Modal", () => {
  it("renders a dialog with header, body and actions", () => {
    const action = vi.fn();
    const modal = new Modal({
      title: "导出设置",
      subtitle: "PNG",
      body: "<p>选项</p>",
      actions: [{ label: "取消" }, { label: "导出", tone: "primary", action }]
    });
    modal.open();

    expect(modal.root.parentElement).toBe(document.body);
    expect(modal.root.classList.contains("lg-modal--open")).toBe(true);
    expect(modal.card.getAttribute("role")).toBe("dialog");
    expect(modal.card.getAttribute("aria-modal")).toBe("true");
    expect(modal.root.querySelector(".lg-modal__title")!.textContent).toBe("导出设置");
    expect(modal.root.querySelector(".lg-modal__subtitle")!.textContent).toBe("PNG");
    expect(modal.bodyElement.textContent).toBe("选项");
    expect(modal.footerElement.querySelectorAll(".lg-modal__action")).toHaveLength(2);
    expect(modal.footerElement.querySelector(".lg-modal__action--primary")).toBeTruthy();

    modal.footerElement.querySelector<HTMLButtonElement>(".lg-modal__action--primary")!.click();
    expect(action).toHaveBeenCalledOnce();
    expect(modal.isOpen).toBe(false);
    expect(modal.root.parentElement).toBeNull();
  });

  it("renders a header icon and custom footer content", () => {
    const modal = openModal({
      title: "Export maps",
      icon: '<svg class="mc-icon"></svg>',
      body: "…",
      footer: '<button class="mc-apply">导出</button>',
      cardClassName: "mc-modal"
    });

    const icon = modal.headerElement.querySelector(".lg-modal__icon")!;
    expect(icon.innerHTML).toContain("mc-icon");
    expect(modal.headerElement.firstElementChild).toBe(icon);
    expect(modal.footerElement.querySelector(".mc-apply")!.textContent).toBe("导出");
    expect(modal.card.classList.contains("mc-modal")).toBe(true);
    modal.close();
  });

  it("appends footer elements in order and keeps actions after them", () => {
    const first = document.createElement("span");
    first.textContent = "左";
    const second = document.createElement("span");
    second.textContent = "中";
    const modal = openModal({
      title: "顺序",
      footer: [first, second],
      actions: [{ label: "确定" }]
    });

    const children = [...modal.footerElement.children].map(node => node.textContent);
    expect(children).toEqual(["左", "中", "确定"]);
    modal.close();
  });

  it("calls onMount once content is ready", () => {
    const onMount = vi.fn();
    const modal = openModal({ title: "onMount", body: "<p>x</p>", onMount });
    expect(onMount).toHaveBeenCalledOnce();
    expect(onMount.mock.calls[0][0]).toBe(modal);
    expect(modal.bodyElement.textContent).toBe("x");
    modal.close();
  });

  it("accepts an element for the icon and clears the previous one", () => {
    const modal = openModal({ title: "图标" });
    const svg = document.createElement("svg");
    modal.setIcon(svg);
    expect(modal.iconElement!.firstElementChild).toBe(svg);
    modal.setIcon('<i class="next"></i>');
    expect(modal.iconElement!.querySelector(".next")).toBeTruthy();
    expect(modal.iconElement!.querySelector("svg")).toBeNull();
    modal.close();
  });

  it("closes on backdrop click, Escape and the header close button", () => {
    const first = openModal({ title: "one", body: "a" });
    first.root.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    expect(first.isOpen).toBe(false);

    const second = openModal({ title: "two", body: "b" });
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(second.isOpen).toBe(false);

    const third = openModal({ title: "three", body: "c" });
    third.root.querySelector<HTMLButtonElement>(".lg-modal__close")!.click();
    expect(third.isOpen).toBe(false);
  });

  it("respects closeOnBackdrop/closeOnEscape/closable options", () => {
    const modal = openModal({ title: "persistent", body: "x", closeOnBackdrop: false, closeOnEscape: false, closable: false });

    modal.root.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    expect(modal.isOpen).toBe(true);
    expect(modal.root.querySelector(".lg-modal__close")).toBeNull();
    modal.close();
  });

  it("maintains a stack: Escape closes only the top modal", () => {
    const bottom = openModal({ title: "bottom" });
    const top = openModal({ title: "top" });

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(top.isOpen).toBe(false);
    expect(bottom.isOpen).toBe(true);

    expect(closeTopModal("test")).toBe(true);
    expect(bottom.isOpen).toBe(false);
    expect(closeTopModal()).toBe(false);
  });

  it("prevents closing when an action returns false", () => {
    const modal = openModal({
      title: "validate",
      actions: [{ label: "保存", action: () => false }]
    });

    modal.footerElement.querySelector<HTMLButtonElement>(".lg-modal__action")!.click();
    expect(modal.isOpen).toBe(true);
  });

  it("restores focus to the previously focused element", () => {
    const trigger = document.createElement("button");
    document.body.appendChild(trigger);
    trigger.focus();

    const modal = openModal({ title: "focus", body: "x", initialFocus: undefined });
    expect(document.activeElement).not.toBe(trigger);

    modal.close();
    expect(document.activeElement).toBe(trigger);
  });

  it("traps Tab inside the dialog", () => {
    const modal = openModal({
      title: "trap",
      closable: false,
      actions: [{ label: "A" }, { label: "B" }]
    });

    const actions = modal.footerElement.querySelectorAll<HTMLButtonElement>(".lg-modal__action");
    actions[actions.length - 1].focus();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));

    expect(document.activeElement).toBe(actions[0]);
  });

  it("renders dynamic actions and body updates", () => {
    const modal = new Modal({ title: "dynamic" }).open();
    modal.addAction({ label: "Later" });
    modal.setBody("<strong>changed</strong>");

    expect(modal.bodyElement.innerHTML).toBe("<strong>changed</strong>");
    expect(modal.footerElement.textContent).toContain("Later");
    modal.close();
  });

  it("resolves confirm() with true/false", async () => {
    const approved = confirm("确定继续？", { confirmLabel: "继续" });
    document.querySelector<HTMLButtonElement>(".lg-modal__action--primary")!.click();
    await expect(approved).resolves.toBe(true);

    const rejected = confirm("确定继续？");
    document.querySelectorAll<HTMLButtonElement>(".lg-modal__action")[0].click();
    await expect(rejected).resolves.toBe(false);
  });

  it("resolves prompt() with the typed value or null", async () => {
    const answered = prompt("项目名", { value: "untitled", placeholder: "名称" });
    const input = document.querySelector<HTMLInputElement>(".lg-modal__input")!;
    expect(input.value).toBe("untitled");
    input.value = "demo";
    document.querySelector<HTMLButtonElement>(".lg-modal__action--primary")!.click();
    await expect(answered).resolves.toBe("demo");

    const cancelled = prompt("项目名");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await expect(cancelled).resolves.toBeNull();
  });

  it("submits prompt() on Enter for single-line input", async () => {
    const answered = prompt("名称", { value: "abc" });
    const input = document.querySelector<HTMLInputElement>(".lg-modal__input")!;
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await expect(answered).resolves.toBe("abc");
  });
});