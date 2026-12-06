import { PropertyPanel } from "@gausszhou/litegui-components/property-panel";
import type {
  PropertySectionSchema,
  PropertyValueChange
} from "@gausszhou/litegui-components/property-panel";
import { LiteGuiElement } from "../base";

/**
 * `<lg-property-panel columns="2" show-filter>`
 *
 * schema 无法用 attribute 表达，通过 JS 属性传入：
 *
 * ```ts
 * const panel = document.querySelector("lg-property-panel");
 * panel.sections = [{ title: "Transform", fields: [{ key: "x", label: "X", type: "number", value: 0 }] }];
 * panel.values = { x: 12 };
 * ```
 *
 * - 值变化：`litegui-change` → `{ key, value, live }`
 * - 值落定：`litegui-commit` → `{ key, value }`
 * - 分组折叠：`litegui-section-toggle` → `{ id, collapsed }`
 */
export class LiteGuiPropertyPanelElement extends LiteGuiElement {
  static observedAttributes = ["columns", "show-filter", "filter-placeholder", "disabled"];
  static hostStyles = ":host { display: block; min-width: 0; }";

  #panel: PropertyPanel | null = null;
  #sections: PropertySectionSchema[] = [];
  #values: Record<string, unknown> = {};

  protected render() {
    const panel = new PropertyPanel({
      columns: this.numberAttr("columns", 1),
      showFilter: this.hasAttribute("show-filter"),
      filterPlaceholder: this.stringAttr("filter-placeholder", "Filter properties"),
      disabled: this.hasAttribute("disabled"),
      onChange: (key: string, value: unknown, meta: { live: boolean }) => {
        this.emit("litegui-change", { key, value, live: meta.live });
      },
      onCommit: (key: string, value: unknown) => {
        this.emit("litegui-commit", { key, value });
      },
      onSectionToggle: (id: string, collapsed: boolean) => {
        this.emit("litegui-section-toggle", { id, collapsed });
      }
    });
    this.#panel = panel;
    this.setComponent(panel);
    panel.setSections(this.#sections);
    if (Object.keys(this.#values).length) panel.setValues(this.#values);
  }

  protected onAttributeChanged(name: string) {
    const panel = this.#panel;
    if (!panel) return;
    if (name === "disabled") {
      panel.setDisabled(this.hasAttribute("disabled"));
      return;
    }
    if (name === "columns" || name === "show-filter" || name === "filter-placeholder") this.rebuild();
  }

  private rebuild() {
    this.#panel?.root.remove();
    this.#panel = null;
    this.render();
  }

  /** 分组与字段定义；赋值会整体重建面板并保留当前值。 */
  get sections(): PropertySectionSchema[] {
    return this.#sections;
  }
  set sections(value: PropertySectionSchema[]) {
    this.#sections = value ?? [];
    const panel = this.#panel;
    if (!panel) return;
    const values = panel.getValues();
    panel.setSections(this.#sections);
    panel.setValues({ ...values, ...this.#values });
  }

  /** 字段值；赋值走 `setValues`，不派发 change。 */
  get values(): Record<string, unknown> {
    return this.#panel?.getValues() ?? { ...this.#values };
  }
  set values(value: Record<string, unknown>) {
    this.#values = value ?? {};
    this.#panel?.setValues(this.#values);
  }

  /** 直接拿到 PropertyPanel 实例（逃生口）。 */
  get panel(): PropertyPanel | null {
    return this.#panel;
  }
}

export type { PropertySectionSchema, PropertyValueChange };

declare global {
  interface HTMLElementTagNameMap {
    "lg-property-panel": LiteGuiPropertyPanelElement;
  }
}
