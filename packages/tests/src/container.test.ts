import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { coreState, findContainer } from "@gausszhou/litegui-core";
import { Container } from "@gausszhou/litegui-components";

const initialState = {
  root: coreState.root,
  content: coreState.content,
  modalbg: coreState.modalbg
};

function resetState(): void {
  coreState.root = null;
  coreState.content = null;
  coreState.modalbg = null;
}

describe("Container", () => {
  beforeEach(resetState);

  afterEach(() => {
    coreState.root = initialState.root;
    coreState.content = initialState.content;
    coreState.modalbg = initialState.modalbg;
  });

  it("builds a single root with marker, theme slot and backdrop", () => {
    const container = new Container();

    expect(container.root.className).toBe("lg-container");
    expect(container.root.hasAttribute("data-lg-container")).toBe(true);
    expect(container.root.hasAttribute("data-lg-theme")).toBe(false);
    expect(container.getTheme()).toBeNull();

    expect(container.backdrop.className).toBe("lg-modal-backdrop");
    expect(container.backdrop.parentElement).toBe(container.root);
    expect(container.root.children).toHaveLength(1);
  });

  it("sets, switches and clears the theme attribute", () => {
    const container = new Container({ theme: "dark" });

    expect(container.getTheme()).toBe("dark");
    expect(container.root.getAttribute("data-lg-theme")).toBe("dark");

    container.setTheme("light");
    expect(container.getTheme()).toBe("light");

    container.setTheme(null);
    expect(container.getTheme()).toBeNull();
    expect(container.root.hasAttribute("data-lg-theme")).toBe(false);
  });

  it("appends content before the backdrop and keeps the backdrop last", () => {
    const container = new Container();
    const button = document.createElement("button");

    container.append(button, "text");

    expect(container.root.firstElementChild).toBe(button);
    expect(container.root.lastElementChild).toBe(container.backdrop);
    expect(container.root.textContent).toContain("text");
  });

  it("mounts into a selector or an element", () => {
    const host = document.createElement("div");
    host.id = "host";
    document.body.appendChild(host);

    const container = new Container({ parent: "#host" });
    expect(container.root.parentElement).toBe(host);

    const other = document.createElement("section");
    document.body.appendChild(other);
    container.mountInto(other);
    expect(container.root.parentElement).toBe(other);
  });

  it("activates as the global root and restores the previous state on dispose", () => {
    const container = new Container();
    const dispose = container.activate();

    expect(container.active).toBe(true);
    expect(coreState.root).toBe(container.root);
    expect(coreState.content).toBe(container.root);
    expect(coreState.modalbg).toBe(container.backdrop);

    dispose();
    expect(container.active).toBe(false);
    expect(coreState.root).toBeNull();
    expect(coreState.content).toBeNull();
    expect(coreState.modalbg).toBeNull();
  });

  it("is idempotent when activated twice", () => {
    const container = new Container();
    const first = container.activate();
    const second = container.activate();

    expect(coreState.root).toBe(container.root);

    second();
    expect(container.active).toBe(false);
    expect(coreState.root).toBeNull();

    // 已经撤销过，再调用一次不应把状态写坏
    first();
    expect(coreState.root).toBeNull();
  });

  it("restores the previous container when the newest one disposes", () => {
    const outer = new Container();
    const inner = new Container();

    outer.activate();
    inner.activate();
    expect(coreState.root).toBe(inner.root);

    inner.dispose();
    expect(coreState.root).toBe(outer.root);
    expect(coreState.modalbg).toBe(outer.backdrop);

    outer.dispose();
    expect(coreState.root).toBeNull();
  });

  it("removes the root from the DOM on dispose", () => {
    const container = new Container();
    document.body.appendChild(container.root);

    container.dispose();

    expect(container.root.parentElement).toBeNull();
  });

  it("is found from descendants, including through shadow DOM", () => {
    const container = new Container();
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    const inner = document.createElement("span");
    inner.className = "inner";
    shadow.appendChild(inner);
    container.append(host);
    document.body.appendChild(container.root);

    expect(findContainer(container.root)).toBe(container.root);
    expect(findContainer(inner)).toBe(container.root);
    expect(findContainer(document.body)).toBeNull();
  });
});
