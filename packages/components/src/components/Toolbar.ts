import { EventMitter } from "@gausszhou/litegui-core";
import { PopupMenu, type PopupMenuItem } from "./PopupMenu";
import { icon } from "./Icons";

export type ToolbarToolType = "toggle" | "button" | "dropdown";

export interface ToolbarMenuItem {
  id?: string;
  label?: string;
  icon?: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  separator?: boolean;
  header?: string;
  action?: () => void;
}

export interface ToolbarTool {
  id: string;
  /** Tooltip / accessible label. */
  label?: string;
  /** Raw SVG markup. */
  icon?: string;
  shortcut?: string;
  /** toggle = 单选高亮（默认）；button = 纯动作；dropdown = 点击弹出菜单 */
  type?: ToolbarToolType;
  disabled?: boolean;
  /** 右侧角标文字（如数量） */
  badge?: string;
  /** dropdown 类型的菜单条目 */
  menu?: ToolbarMenuItem[];
  /** 图标尺寸，默认 default(15px) */
  size?: "default" | "small" | "large";
}

export interface ToolbarGroup {
  id?: string;
  /** 组标签（横向时显示在上方，纵向时作为分组标题） */
  label?: string;
  tools: ToolbarTool[];
}

export interface ToolbarOptions {
  id?: string;
  className?: string;
  tools?: ToolbarTool[];
  /** 分组；提供后优先于 tools（tools 视为单个无标签分组） */
  groups?: ToolbarGroup[];
  active?: string | null;
  /** Vertical strip (default) or horizontal bar. */
  orientation?: "vertical" | "horizontal";
  /** Optional title shown above the tools. */
  title?: string;
  /** 容器变窄时把放不下的工具收进「更多」菜单，默认关闭 */
  overflow?: boolean;
  overflowLabel?: string;
  /** 组之间是否显示分隔线，默认 true */
  separators?: boolean;
}

interface ToolRecord {
  tool: ToolbarTool;
  button: HTMLButtonElement;
  group: ToolbarGroup;
}

/**
 * Toolbar — 工具条（纵向工具轨 / 横向命令条）。
 *
 * 1.0 用法完全保留（`tools` + `active` + `setTools` / `setActive` / `getTools`）；
 * v2 新增：
 * - `groups`：分组（可带标签），组间自动补分隔线
 * - `type`：`toggle`（默认，单选高亮）/ `button`（纯动作）/ `dropdown`（弹出 `PopupMenu`）
 * - `disabled` / `badge` / `size` 与 `updateTool()` 增量更新
 * - `overflow: true`：容器变窄时把尾部工具收进「更多」菜单
 *
 * ```ts
 * const bar = new Toolbar({
 *   orientation: "horizontal",
 *   groups: [
 *     { label: "文件", tools: [{ id: "new", icon: icon("file"), label: "新建" }] },
 *     {
 *       label: "视图",
 *       tools: [
 *         { id: "zoom", icon: icon("zoom-in"), label: "缩放", type: "dropdown",
 *           menu: [{ label: "放大", action: zoomIn }, { label: "缩小", action: zoomOut }] }
 *       ]
 *     }
 *   ],
 *   overflow: true
 * });
 * ```
 *
 * BEM:
 *   .lg-toolbar, --vertical/--horizontal
 *   __title, __tools, __group [--labeled], __group-label, __separator
 *   __tool [--active/--disabled/--dropdown/--small/--large], __icon, __shortcut, __badge, __caret
 *   __overflow
 */
export class Toolbar extends EventMitter {
  public root: HTMLElement;
  public toolsElement: HTMLElement;
  public active: string | null = null;
  public overflowButton: HTMLButtonElement | null = null;

  private options: ToolbarOptions;
  private groups: ToolbarGroup[] = [];
  private records = new Map<string, ToolRecord>();
  private titleElement: HTMLElement | null = null;
  private overflowMenu: PopupMenu | null = null;
  private dropdownMenu: PopupMenu | null = null;
  private hiddenTools: string[] = [];
  private resizeObserver: ResizeObserver | null = null;

  constructor(options: ToolbarOptions = {}) {
    super();
    this.options = options;
    const orientation = options.orientation || "vertical";
    this.root = document.createElement("div");
    this.root.className = [
      "lg-toolbar",
      orientation === "horizontal" ? "lg-toolbar--horizontal" : "lg-toolbar--vertical",
      options.className || ""
    ]
      .filter(Boolean)
      .join(" ");
    if (options.id) this.root.id = options.id;

    if (options.title) this.setTitle(options.title);

    this.toolsElement = document.createElement("div");
    this.toolsElement.className = "lg-toolbar__tools";
    this.root.appendChild(this.toolsElement);

    if (options.groups) this.setGroups(options.groups);
    else this.setTools(options.tools || []);

    if (options.active !== undefined) this.setActive(options.active);
    if (options.overflow) this.enableOverflow();
  }

  setTitle(title: string) {
    if (!this.titleElement) {
      this.titleElement = document.createElement("div");
      this.titleElement.className = "lg-toolbar__title";
      this.root.prepend(this.titleElement);
    }
    this.titleElement.textContent = title;
    return this;
  }

  /** 设置扁平工具列表（等价于单个无标签分组） */
  setTools(tools: ToolbarTool[]) {
    return this.setGroups([{ tools }]);
  }

  /** 设置分组工具条（组间自动补分隔线） */
  setGroups(groups: ToolbarGroup[]) {
    this.groups = groups;
    this.records.clear();
    this.hiddenTools = [];
    this.overflowMenu?.close();
    this.overflowMenu = null;
    this.overflowButton = null;
    this.toolsElement.innerHTML = "";

    const showSeparators = this.options.separators !== false;
    groups.forEach((group, index) => {
      if (index > 0 && showSeparators) {
        const separator = document.createElement("div");
        separator.className = "lg-toolbar__separator";
        separator.setAttribute("role", "separator");
        this.toolsElement.appendChild(separator);
      }

      const groupElement = document.createElement("div");
      groupElement.className = "lg-toolbar__group";
      if (group.label) {
        groupElement.classList.add("lg-toolbar__group--labeled");
        const label = document.createElement("div");
        label.className = "lg-toolbar__group-label";
        label.textContent = group.label;
        groupElement.appendChild(label);
      }

      for (const tool of group.tools) {
        groupElement.appendChild(this.createButton(tool, group));
      }
      this.toolsElement.appendChild(groupElement);
    });

    if (this.active && !this.records.has(this.active)) this.active = null;
    this.renderActive();
    if (this.options.overflow) this.scheduleOverflow();
    this.emit("tools-change", this.getTools());
    return this;
  }

  getTools(): ToolbarTool[] {
    return [...this.records.values()].map(record => record.tool);
  }

  getGroups(): ToolbarGroup[] {
    return this.groups;
  }

  /** 增量更新某个工具（图标/标签/禁用/角标/菜单），不重建整条工具条 */
  updateTool(id: string, patch: Partial<ToolbarTool>): this {
    const record = this.records.get(id);
    if (!record) return this;
    record.tool = { ...record.tool, ...patch };
    this.renderTool(record);
    this.renderActive();
    if (this.options.overflow) this.scheduleOverflow();
    return this;
  }

  setActive(id: string | null, emit = false) {
    if (id && !this.records.has(id)) return this;
    this.active = id;
    this.renderActive();
    if (emit) this.emit("change", id);
    return this;
  }

  getActive() {
    return this.active;
  }

  /** 取某个工具的按钮元素（用于外挂内容） */
  getToolElement(id: string): HTMLButtonElement | null {
    return this.records.get(id)?.button ?? null;
  }

  /** 主动触发一次溢出计算 */
  layout(): this {
    this.applyOverflow();
    return this;
  }

  private createButton(tool: ToolbarTool, group: ToolbarGroup): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "lg-toolbar__tool";
    button.dataset.tool = tool.id;

    const record: ToolRecord = { tool, button, group };
    this.records.set(tool.id, record);

    button.addEventListener("click", event => {
      if (record.tool.disabled) return;
      if (record.tool.type === "dropdown") {
        this.openDropdown(record, event);
        return;
      }
      if (record.tool.type === "button") {
        this.emit("action", record.tool.id);
        this.emit("change", record.tool.id);
        return;
      }
      this.setActive(record.tool.id, true);
    });

    this.renderTool(record);
    return button;
  }

  private renderTool(record: ToolRecord): void {
    const { tool, button } = record;
    button.innerHTML = "";
    button.className = [
      "lg-toolbar__tool",
      tool.type === "dropdown" ? "lg-toolbar__tool--dropdown" : "",
      tool.size === "small" ? "lg-toolbar__tool--small" : tool.size === "large" ? "lg-toolbar__tool--large" : ""
    ]
      .filter(Boolean)
      .join(" ");
    button.title = tool.label ? (tool.shortcut ? `${tool.label} (${tool.shortcut})` : tool.label) : tool.id;
    button.setAttribute("aria-label", tool.label || tool.id);
    button.disabled = Boolean(tool.disabled);
    button.classList.toggle("lg-toolbar__tool--disabled", Boolean(tool.disabled));

    if (tool.icon) {
      const iconElement = document.createElement("span");
      iconElement.className = "lg-toolbar__icon";
      iconElement.innerHTML = tool.icon;
      button.appendChild(iconElement);
    } else {
      const label = document.createElement("span");
      label.className = "lg-toolbar__label";
      label.textContent = tool.label || tool.id;
      button.appendChild(label);
    }

    if (tool.shortcut) {
      const badge = document.createElement("span");
      badge.className = "lg-toolbar__shortcut";
      badge.textContent = tool.shortcut;
      button.appendChild(badge);
    }

    if (tool.badge) {
      const badge = document.createElement("span");
      badge.className = "lg-toolbar__badge";
      badge.textContent = tool.badge;
      button.appendChild(badge);
    }

    if (tool.type === "dropdown") {
      const caret = document.createElement("span");
      caret.className = "lg-toolbar__caret";
      caret.innerHTML = icon("chevron-down", { size: 8 });
      button.appendChild(caret);
    }
  }

  private openDropdown(record: ToolRecord, event?: MouseEvent): void {
    const items = record.tool.menu ?? [];
    this.dropdownMenu?.close();
    this.overflowMenu?.close();
    const menu = new PopupMenu(
      items.map(item => ({
        id: item.id,
        label: item.label,
        icon: item.icon,
        shortcut: item.shortcut,
        checked: item.checked,
        disabled: item.disabled,
        danger: item.danger,
        separator: item.separator,
        header: item.header,
        action: item.action
      })),
      {
        ariaLabel: record.tool.label ?? record.tool.id,
        placement: this.options.orientation === "horizontal" ? "bottom-start" : "right-start"
      }
    );
    menu.on("select", () => this.emit("dropdown-select", { tool: record.tool.id }));
    const anchor = event?.currentTarget instanceof HTMLElement ? event.currentTarget : record.button;
    menu.open(anchor);
    this.dropdownMenu = menu;
  }

  private renderActive(): void {
    for (const [id, record] of this.records) {
      const selected = id === this.active;
      record.button.classList.toggle("lg-toolbar__tool--active", selected && record.tool.type !== "button" && record.tool.type !== "dropdown");
      record.button.setAttribute("aria-pressed", selected ? "true" : "false");
    }
  }

  /* ------------------------------------------------------------------ 溢出 */

  private enableOverflow(): void {
    if (!this.overflowButton) {
      this.overflowButton = document.createElement("button");
      this.overflowButton.type = "button";
      this.overflowButton.className = "lg-toolbar__tool lg-toolbar__overflow";
      this.overflowButton.title = this.options.overflowLabel ?? "更多";
      this.overflowButton.setAttribute("aria-label", this.options.overflowLabel ?? "More tools");
      this.overflowButton.setAttribute("aria-haspopup", "menu");
      this.overflowButton.innerHTML = icon("more", { size: 14 });
      this.overflowButton.hidden = true;
      this.overflowButton.addEventListener("click", () => this.openOverflowMenu());
      this.root.appendChild(this.overflowButton);
    }
    if (typeof ResizeObserver !== "undefined" && !this.resizeObserver) {
      this.resizeObserver = new ResizeObserver(() => this.applyOverflow());
      this.resizeObserver.observe(this.root);
    }
    this.scheduleOverflow();
    return;
  }

  private scheduleOverflow(): void {
    if (!this.options.overflow) return;
    requestAnimationFrame(() => this.applyOverflow());
  }

  /** 按可见尺寸把尾部工具收进「更多」菜单 */
  private applyOverflow(): void {
    if (!this.options.overflow || !this.overflowButton) return;
    const horizontal = this.options.orientation === "horizontal";

    // 先全部恢复可见，再重新测量
    for (const record of this.records.values()) record.button.hidden = false;
    this.hiddenTools = [];
    this.overflowButton.hidden = true;

    const containerSize = horizontal ? this.root.clientWidth : this.root.clientHeight;
    if (!containerSize) return;

    const buttonSize = 34; // 溢出按钮占位
    const groups = [...this.toolsElement.querySelectorAll<HTMLElement>(".lg-toolbar__group")];
    let used = 0;
    const groupsWithSeparator = groups.length > 1 && this.options.separators !== false;
    const separatorSize = horizontal ? 9 : 9;

    let hiddenStart = -1;
    let index = 0;
    for (const group of groups) {
      const groupButtons = [...group.querySelectorAll<HTMLButtonElement>(".lg-toolbar__tool")];
      if (index > 0 && groupsWithSeparator) used += separatorSize;
      if (group.classList.contains("lg-toolbar__group--labeled")) used += horizontal ? 0 : 18;

      for (const button of groupButtons) {
        const size = (horizontal ? button.offsetWidth : button.offsetHeight) + 2;
        const limit = containerSize - buttonSize;
        if (hiddenStart === -1 && used + size > limit) hiddenStart = index;
        if (hiddenStart !== -1) this.hiddenTools.push(button.dataset.tool!);
        used += size;
        index += 1;
      }
    }

    if (!this.hiddenTools.length) return;
    // 至少保留一个可见工具，避免整条收进菜单
    if (this.hiddenTools.length === this.records.size) {
      const last = this.hiddenTools.pop();
      if (last) {
        const record = this.records.get(last);
        if (record) record.button.hidden = false;
      }
    }
    if (!this.hiddenTools.length) return;

    for (const id of this.hiddenTools) {
      const record = this.records.get(id);
      if (record) record.button.hidden = true;
    }
    this.overflowButton.hidden = false;
  }

  private openOverflowMenu(): void {
    if (!this.overflowButton || !this.hiddenTools.length) return;
    const items: PopupMenuItem[] = this.hiddenTools.map(id => {
      const record = this.records.get(id)!;
      const tool = record.tool;
      return {
        id: tool.id,
        label: tool.label ?? tool.id,
        shortcut: tool.shortcut,
        checked: tool.type === "toggle" ? tool.id === this.active : undefined,
        disabled: tool.disabled,
        danger: false,
        action: () => {
          if (tool.type === "dropdown") this.openDropdown(record);
          else if (tool.type === "button") this.emit("action", tool.id);
          else this.setActive(tool.id, true);
        }
      };
    });
    this.overflowMenu?.close();
    this.overflowMenu = new PopupMenu(items, { ariaLabel: "More tools", placement: "bottom-end" });
    this.overflowMenu.open(this.overflowButton);
  }

  appendTo(parent: HTMLElement) {
    parent.appendChild(this.root);
    return this;
  }
}

export default Toolbar;