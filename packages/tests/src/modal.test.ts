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