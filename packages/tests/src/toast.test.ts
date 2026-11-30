import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastHost, configureToast, dismissAllToasts, getToastHost, toast } from "@gausszhou/litegui-components";

describe("ToastHost", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    dismissAllToasts();
  });

  it("appends messages to the body and auto-dismisses after the duration", () => {
    const host = new ToastHost({ duration: 1000 });
    const handle = host.show("已保存", { tone: "success" });

    expect(host.root.parentElement).toBe(document.body);
    expect(host.root.className).toContain("lg-toast-host--bottom");
    expect(handle.element.textContent).toContain("已保存");
    expect(handle.element.className).toContain("lg-toast--success");
    expect(host.size).toBe(1);

    vi.advanceTimersByTime(1000);
    expect(host.size).toBe(0);
    expect(host.root.querySelector(".lg-toast")).toBeNull();
  });

  it("keeps messages when duration is 0", () => {
    const host = new ToastHost();
    host.show("常驻", { duration: 0 });

    vi.advanceTimersByTime(10_000);
    expect(host.size).toBe(1);
  });

  it("dedupes by id and restarts the timer", () => {
    const host = new ToastHost({ duration: 1000 });
    host.show("第一次", { id: "save" });
    vi.advanceTimersByTime(600);
    const handle = host.show("第二次", { id: "save" });

    expect(host.size).toBe(1);
    expect(handle.element.textContent).toContain("第二次");

    vi.advanceTimersByTime(600);
    expect(host.size).toBe(1);
    vi.advanceTimersByTime(400);
    expect(host.size).toBe(0);
  });

  it("enforces the max visible count by dropping the oldest", () => {
    const host = new ToastHost({ max: 2, duration: 0 });
    host.show("a");
    host.show("b");
    host.show("c");

    expect(host.size).toBe(2);
    expect(host.root.textContent).not.toContain("a");
    expect(host.root.textContent).toContain("c");
  });

  it("supports explicit dismissal via id and handle", () => {
    const host = new ToastHost({ duration: 0 });
    const handle = host.show("x", { id: "x1" });
    host.show("y", { id: "y1" });

    handle.dismiss();
    expect(host.size).toBe(1);
    host.dismiss("y1");
    expect(host.size).toBe(0);
  });

  it("renders a close button when asked", () => {
    const host = new ToastHost({ duration: 0 });
    const handle = host.show("可关闭", { closeLabel: "关闭" });
    const close = handle.element.querySelector<HTMLButtonElement>(".lg-toast__close");

    expect(close).toBeTruthy();
    close!.click();
    expect(host.size).toBe(0);
  });

  it("emits show/dismiss events", () => {
    const host = new ToastHost({ duration: 0 });
    const shown = vi.fn();
    const dismissed = vi.fn();
    host.on("show", shown);
    host.on("dismiss", dismissed);

    host.show("event", { id: "e" });
    host.dismiss("e");

    expect(shown).toHaveBeenCalledOnce();
    expect(dismissed).toHaveBeenCalledWith({ id: "e" });
  });

  it("shares a default singleton and can be reconfigured", () => {
    const host = getToastHost();
    expect(getToastHost()).toBe(host);

    toast("默认主机");
    expect(host.root.textContent).toContain("默认主机");

    const replaced = configureToast({ placement: "top" });
    expect(replaced).not.toBe(host);
    expect(getToastHost()).toBe(replaced);
    expect(replaced.root.className).toContain("lg-toast-host--top");
  });
});