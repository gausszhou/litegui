import { describe, expect, it, vi } from "vitest";
import { PropertyPanel } from "@gausszhou/litegui-components";

function row(panel: PropertyPanel, key: string): HTMLElement {
  const element = panel.root.querySelector<HTMLElement>(`.lg-property-panel__row[data-key="${key}"]`);
  if (!element) throw new Error(`row ${key} not found`);
  return element;
}

function createPanel() {
  const changes: Array<{ key: string; value: unknown; live: boolean }> = [];
  const commits: Array<{ key: string; value: unknown }> = [];
  const panel = new PropertyPanel({
    sections: [
      {
        id: "transform",
        title: "变换",
        fields: [
          { key: "x", label: "X", type: "number", value: 0, min: -100, max: 100, step: 1, unit: "px", defaultValue: 0 },
          { key: "scale", label: "缩放", type: "slider", value: 1, min: 0, max: 4, step: 0.1 },
          { key: "fill", label: "填充", type: "color", value: "#ff8800" },
          { key: "mode", label: "模式", type: "select", value: "a", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] },
          { key: "visible", label: "可见", type: "toggle", value: true },
          { key: "name", label: "名称", type: "text", value: "layer" },
          { key: "position", label: "位置", type: "vector", value: [1, 2, 3], components: 3 },
          { key: "bytes", label: "大小", type: "readonly", value: "1.2 MB" }
        ]
      }
    ],
    onChange: (key, value, meta) => changes.push({ key, value, live: meta.live }),
    onCommit: (key, value) => commits.push({ key, value })
  });
  return { panel, changes, commits };
}

describe("PropertyPanel", () => {
  it("renders sections, rows and labels", () => {
    const { panel } = createPanel();

    expect(panel.root.className).toContain("lg-property-panel");
    const section = panel.root.querySelector(".lg-property-panel__section")!;
    expect(section.querySelector(".lg-property-panel__section-title")!.textContent).toBe("变换");
    expect(panel.root.querySelectorAll(".lg-property-panel__row")).toHaveLength(8);
    expect(row(panel, "x").querySelector(".lg-property-panel__label")!.textContent).toBe("X");
    expect(row(panel, "x").querySelector(".lg-number-field__unit")!.textContent).toBe("px");
  });

  it("commits number fields through change events", () => {
    const { panel, changes, commits } = createPanel();
    const input = row(panel, "x").querySelector<HTMLInputElement>(".lg-number-field__input")!;

    input.value = "12";
    input.dispatchEvent(new Event("change"));

    expect(panel.getValue("x")).toBe(12);
    expect(changes.at(-1)).toEqual({ key: "x", value: 12, live: false });
    expect(commits.at(-1)).toEqual({ key: "x", value: 12 });
  });

  it("emits live changes for sliders and commits on release", () => {
    const { panel, changes, commits } = createPanel();
    const range = row(panel, "scale").querySelector<HTMLInputElement>(".lg-slider-row__range")!;

    range.value = "2.5";
    range.dispatchEvent(new Event("input", { bubbles: true }));
    expect(panel.getValue("scale")).toBe(2.5);
    expect(changes.at(-1)).toEqual({ key: "scale", value: 2.5, live: true });

    range.dispatchEvent(new Event("change", { bubbles: true }));
    expect(commits.at(-1)).toEqual({ key: "scale", value: 2.5 });
  });

  it("handles color swatch and hex editing", () => {
    const { panel, commits } = createPanel();
    const wrap = row(panel, "fill");
    const swatch = wrap.querySelector<HTMLInputElement>(".lg-property-panel__swatch")!;
    const hex = wrap.querySelector<HTMLInputElement>(".lg-property-panel__hex")!;

    swatch.value = "#00ff00";
    swatch.dispatchEvent(new Event("change"));
    expect(commits.at(-1)).toEqual({ key: "fill", value: "#00ff00" });
    expect(hex.value).toBe("#00ff00");

    hex.value = "#112233";
    hex.dispatchEvent(new Event("change"));
    expect(panel.getValue("fill")).toBe("#112233");
    expect(commits.at(-1)).toEqual({ key: "fill", value: "#112233" });
  });

  it("commits select and toggle changes", () => {
    const { panel, commits } = createPanel();
    const select = row(panel, "mode").querySelector<HTMLSelectElement>(".lg-property-panel__select")!;
    select.value = "b";
    select.dispatchEvent(new Event("change"));
    expect(panel.getValue("mode")).toBe("b");
    expect(commits.at(-1)).toEqual({ key: "mode", value: "b" });

    const toggle = row(panel, "visible").querySelector<HTMLInputElement>(".lg-property-panel__toggle")!;
    toggle.checked = false;
    toggle.dispatchEvent(new Event("change"));
    expect(panel.getValue("visible")).toBe(false);
    expect(commits.at(-1)).toEqual({ key: "visible", value: false });
  });

  it("emits live text changes and commits on change", () => {
    const { panel, changes, commits } = createPanel();
    const input = row(panel, "name").querySelector<HTMLInputElement>(".lg-property-panel__text")!;

    input.value = "hero";
    input.dispatchEvent(new Event("input"));
    expect(changes.at(-1)!.live).toBe(true);

    input.dispatchEvent(new Event("change"));
    expect(commits.at(-1)).toEqual({ key: "name", value: "hero" });
  });

  it("keeps vector components in an array", () => {
    const { panel, commits } = createPanel();
    const fields = row(panel, "position").querySelectorAll<HTMLInputElement>(".lg-number-field__input");
    expect(fields).toHaveLength(3);

    fields[1].value = "42";
    fields[1].dispatchEvent(new Event("change"));

    expect(panel.getValue("position")).toEqual([1, 42, 3]);
    expect(commits.at(-1)).toEqual({ key: "position", value: [1, 42, 3] });
  });

  it("renders readonly values", () => {
    const { panel } = createPanel();
    expect(row(panel, "bytes").querySelector(".lg-property-panel__readonly")!.textContent).toBe("1.2 MB");
  });

  it("sets values silently and can emit on request", () => {
    const { panel, changes } = createPanel();
    const before = changes.length;

    panel.setValues({ x: 7, name: "next" });
    expect(panel.getValues()).toMatchObject({ x: 7, name: "next" });
    expect(changes).toHaveLength(before);

    panel.setValues({ x: 8 }, { silent: false });
    expect(changes.at(-1)!.key).toBe("x");
  });

  it("evaluates visible() after value changes", () => {
    const panel = new PropertyPanel({
      sections: [
        {
          title: "条件",
          fields: [
            { key: "show", label: "显示", type: "toggle", value: false },
            { key: "detail", label: "详情", type: "text", value: "", visible: values => values.show === true }
          ]
        }
      ]
    });

    expect(row(panel, "detail").hidden).toBe(true);
    panel.setValues({ show: true });
    expect(row(panel, "detail").hidden).toBe(false);
  });

  it("collapses sections by click and API", () => {
    const toggles: Array<{ id: string; collapsed: boolean }> = [];
    const { panel } = createPanel();
    panel.options.onSectionToggle = (id, collapsed) => toggles.push({ id, collapsed });

    const section = panel.root.querySelector<HTMLElement>(".lg-property-panel__section")!;
    const header = section.querySelector<HTMLElement>(".lg-property-panel__section-header")!;
    header.click();

    expect(section.classList.contains("lg-property-panel__section--collapsed")).toBe(true);
    expect(section.querySelector<HTMLElement>(".lg-property-panel__section-body")!.hidden).toBe(true);
    expect(toggles.at(-1)).toEqual({ id: "transform", collapsed: true });

    panel.setSectionCollapsed("transform", false);
    expect(section.querySelector<HTMLElement>(".lg-property-panel__section-body")!.hidden).toBe(false);
  });

  it("filters rows by label or key", () => {
    const { panel } = createPanel();

    panel.filter("缩放");
    expect(row(panel, "scale").hidden).toBe(false);
    expect(row(panel, "x").hidden).toBe(true);

    panel.filter("");
    expect(row(panel, "x").hidden).toBe(false);
  });

  it("resets fields with defaultValue", () => {
    const { panel, commits } = createPanel();
    panel.setValues({ x: 33 });
    const reset = row(panel, "x").querySelector<HTMLButtonElement>(".lg-property-panel__reset")!;
    reset.click();

    expect(panel.getValue("x")).toBe(0);
    expect(commits.at(-1)).toEqual({ key: "x", value: 0 });
  });

  it("disables every control", () => {
    const { panel } = createPanel();
    panel.setDisabled(true);

    for (const input of panel.root.querySelectorAll<HTMLInputElement>("input, select, textarea")) {
      expect(input.disabled).toBe(true);
    }
    expect(panel.root.classList.contains("lg-property-panel--disabled")).toBe(true);
  });

  it("supports custom fields with sync", () => {
    const sync = vi.fn();
    const panel = new PropertyPanel({
      sections: [
        {
          title: "自定义",
          fields: [
            {
              key: "custom",
              label: "自定义",
              type: "custom",
              value: 1,
              render: ({ value }) => {
                const node = document.createElement("span");
                node.textContent = String(value);
                return node;
              },
              sync
            }
          ]
        }
      ]
    });

    panel.setValues({ custom: 9 });
    expect(sync).toHaveBeenCalledWith(expect.any(HTMLElement), 9);
  });

  it("rebuilds a row when its schema changes", () => {
    const panel = new PropertyPanel({
      sections: [{ title: "更新", fields: [{ key: "mode", label: "模式", type: "select", value: "a", options: [{ value: "a", label: "A" }] }] }]
    });

    panel.updateField("mode", { options: [{ value: "a", label: "A" }, { value: "c", label: "C" }] });
    expect(row(panel, "mode").querySelectorAll("option")).toHaveLength(2);
  });

  it("supports two-column layout and section actions", () => {
    const action = vi.fn();
    const panel = new PropertyPanel({
      columns: 2,
      sections: [
        {
          title: "双列",
          actions: [{ label: "…", action }],
          fields: [{ key: "a", label: "A", type: "text", value: "" }]
        }
      ]
    });

    expect(panel.root.classList.contains("lg-property-panel--two-columns")).toBe(true);
    panel.root.querySelector<HTMLButtonElement>(".lg-property-panel__section-action")!.click();
    expect(action).toHaveBeenCalledOnce();
  });

  it("keeps actions usable on non-collapsible sections", () => {
    const action = vi.fn();
    const panel = new PropertyPanel({
      sections: [
        {
          title: "固定",
          collapsible: false,
          actions: [{ label: "+", action }],
          fields: [{ key: "a", label: "A", type: "text", value: "" }]
        }
      ]
    });

    const header = panel.root.querySelector<HTMLElement>(".lg-property-panel__section-header")!;
    expect(header.getAttribute("role")).toBe("heading");
    expect(header.getAttribute("aria-disabled")).toBeNull();
    expect(header.getAttribute("aria-expanded")).toBeNull();

    panel.root.querySelector<HTMLButtonElement>(".lg-property-panel__section-action")!.click();
    expect(action).toHaveBeenCalledOnce();
  });

  it("renders an optional filter input", () => {
    const panel = new PropertyPanel({ showFilter: true, sections: [] });
    expect(panel.filterElement).toBeTruthy();
    expect(panel.root.querySelector(".lg-property-panel__filter")).toBe(panel.filterElement);
  });
});