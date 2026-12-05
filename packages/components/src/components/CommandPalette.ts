import { EventMitter, getRoot } from "@gausszhou/litegui-core";

export interface CommandPaletteItem {
  /** 稳定 id，用于测试钩子与 `getActiveItem()` */
  id?: string;
  label: string;
  /** 分类路径，渲染成「分类 › 命令」；数组按顺序拼接 */
  category?: string | string[];
  /** 右侧次要说明（与 shortcut 二选一或并存） */
  hint?: string;
  /** 快捷键提示，例如 `Ctrl+K` */
  shortcut?: string;
  /** 已注册的图标名（见 `registerIcons`） */
  icon?: string;
  /** 额外参与匹配的词，不参与渲染（例如英文别名） */
  keywords?: string;
  disabled?: boolean;
  /** 附加到结果行上的属性，便于测试钩子 */
  attrs?: Record<string, string>;
  /** 回车 / 点击后执行 */
  run?: () => void;
}

export interface CommandPaletteOptions {
  /** 命令集合；传函数则每次打开/查询时现算 */
  items: CommandPaletteItem[] | (() => CommandPaletteItem[]);
  placeholder?: string;
  /** 无障碍标签，同时作为标题文本 */
  title?: string;
  emptyText?: string;
  /** 底部操作提示；传 null 隐藏 */
  footer?: string | null;
  /** 最多展示多少条结果，默认 50 */
  maxResults?: number;
  /** 浮层挂载容器，默认 `getRoot()` */
  container?: HTMLElement | string;
  className?: string;
  /** 自定义排序：返回 >0 的分数参与排序，返回 0 表示一条都不匹配 */
  score?: (item: CommandPaletteItem, query: string) => number | null;
  onRun?: (item: CommandPaletteItem, palette: CommandPalette) => void;
  onOpen?: (palette: CommandPalette) => void;
  onClose?: (palette: CommandPalette) => void;
}

interface Match {
  item: CommandPaletteItem;
  score: number;
  /** 命中字符在 label 中的下标，用于高亮 */
  indices: number[];
}

const DEFAULT_FOOTER = "↑↓ 选择 · ↵ 运行 · Esc 关闭";
let uid = 0;

/**
 * 把查询串按子序列方式匹配到文本上，并给出分数与命中下标。
 *
 * 打分规则（模仿命令面板的常见手感）：
 * - 连续命中、词首命中、开头命中加权；
 * - 文本越长惩罚越大，避免「AveryLongCommandName」压过精确短名；
 * - 只要字符按顺序出现就算命中，因此 `fmt` 能搜到 `Format Document`。
 */
function fuzzyMatch(text: string, query: string): { score: number; indices: number[] } | null {
  if (!query) return { score: 0, indices: [] };
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const indices: number[] = [];

  let score = 0;
  let textIndex = 0;
  let lastMatch = -2;
  let streak = 0;

  for (const char of lowerQuery) {
    const found = lowerText.indexOf(char, textIndex);
    if (found === -1) return null;
    indices.push(found);
    if (found === lastMatch + 1) {
      streak += 1;
      score += 8 + streak * 2;
    } else {
      streak = 0;
      score += 1;
    }
    // 词首 / 开头命中额外加权
    if (found === 0) score += 14;
    else if (/[\s\-_/.·›]/.test(text[found - 1])) score += 10;
    else if (text[found] !== text[found].toLowerCase() && text[found - 1] === text[found - 1].toLowerCase()) score += 6;
    lastMatch = found;
    textIndex = found + 1;
  }

  return { score: score - Math.min(20, Math.floor(text.length / 8)), indices };
}

/** 命令面板：`Ctrl+K` 一类的全屏命令搜索浮层。 */
export class CommandPalette extends EventMitter {
  public readonly root: HTMLElement;
  public readonly dialog: HTMLElement;
  public readonly input: HTMLInputElement;
  public readonly list: HTMLElement;

  private readonly options: CommandPaletteOptions;
  private readonly name = `lg-command-palette-${++uid}`;
  private results: Match[] = [];
  private activeIndex = 0;
  private opened = false;
  private host: HTMLElement | null = null;

  constructor(options: CommandPaletteOptions) {
    super();
    this.options = options;
    this.root = document.createElement("div");
    this.root.className = ["lg-command-palette", options.className].filter(Boolean).join(" ");
    this.root.dataset.state = "closed";

    this.dialog = document.createElement("div");
    this.dialog.className = "lg-command-palette__dialog";
    this.dialog.setAttribute("role", "dialog");
    this.dialog.setAttribute("aria-modal", "true");
    this.dialog.setAttribute("aria-label", options.title ?? "Command palette");

    const search = document.createElement("div");
    search.className = "lg-command-palette__search";

    const icon = document.createElement("span");
    icon.className = "lg-command-palette__search-icon";
    icon.innerHTML =
      '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/></svg>';

    this.input = document.createElement("input");
    this.input.className = "lg-command-palette__input";
    this.input.type = "text";
    this.input.spellcheck = false;
    this.input.autocomplete = "off";
    this.input.placeholder = options.placeholder ?? "Type a command…";
    this.input.setAttribute("role", "combobox");
    this.input.setAttribute("aria-expanded", "true");
    this.input.setAttribute("aria-controls", `${this.name}-list`);
    this.input.setAttribute("aria-autocomplete", "list");
    this.input.addEventListener("input", () => this.applyQuery(this.input.value));
    this.input.addEventListener("keydown", event => this.handleKeyDown(event));
    search.append(icon, this.input);

    this.list = document.createElement("div");
    this.list.className = "lg-command-palette__list";
    this.list.id = `${this.name}-list`;
    this.list.setAttribute("role", "listbox");
    this.list.setAttribute("aria-label", options.title ?? "Commands");

    this.dialog.append(search, this.list);

    if (options.footer !== null) {
      const footer = document.createElement("div");
      footer.className = "lg-command-palette__footer";
      footer.textContent = options.footer ?? DEFAULT_FOOTER;
      this.dialog.append(footer);
    }

    this.root.append(this.dialog);
    this.root.addEventListener("pointerdown", event => {
      if (event.target === this.root) this.close();
    });
    // 浮层外点：输入框失焦时浏览器会给 body，这里用捕获阶段的 pointerdown 兜住
    this.root.addEventListener("focusout", event => {
      const next = event.relatedTarget as Node | null;
      if (!next || !this.dialog.contains(next)) return;
    });
  }

  get isOpen(): boolean {
    return this.opened;
  }

  get query(): string {
    return this.input.value;
  }

  /** 当前展示的结果（已排序、已截断） */
  getResults(): CommandPaletteItem[] {
    return this.results.map(match => match.item);
  }

  getActiveItem(): CommandPaletteItem | null {
    return this.results[this.activeIndex]?.item ?? null;
  }

  setItems(items: CommandPaletteOptions["items"]): this {
    this.options.items = items;
    if (this.opened) this.applyQuery(this.input.value);
    return this;
  }

  /** 打开浮层；打开时清空查询是面板惯例，可传 query 预填 */
  open(query = ""): this {
    if (this.opened) {
      this.input.value = query;
      this.applyQuery(query);
      this.input.focus();
      return this;
    }
    this.host = this.resolveHost();
    this.host.appendChild(this.root);
    this.root.dataset.state = "open";
    this.opened = true;
    this.input.value = query;
    this.applyQuery(query);
    this.input.focus();
    this.input.select();
    this.emit("open", this);
    this.options.onOpen?.(this);
    return this;
  }

  close(): this {
    if (!this.opened) return this;
    this.opened = false;
    this.root.dataset.state = "closed";
    this.root.remove();
    this.host = null;
    this.input.blur();
    this.emit("close", this);
    this.options.onClose?.(this);
    return this;
  }

  toggle(query = ""): this {
    return this.opened ? this.close() : this.open(query);
  }

  /** 只换查询串，不改变打开状态 */
  setQuery(query: string): this {
    this.input.value = query;
    if (this.opened) this.applyQuery(query);
    return this;
  }

  /** 重新现算条目并重排当前结果 */
  refresh(): this {
    if (this.opened) this.applyQuery(this.input.value);
    return this;
  }

  /** 执行指定结果行（默认当前高亮行） */
  runActive(): this {
    const active = this.results[this.activeIndex]?.item;
    if (active) this.run(active);
    return this;
  }

  destroy(): void {
    this.close();
    this.removeAllListeners();
  }

  /* ---------------------------------------------------------------- 内部 */

  private resolveHost(): HTMLElement {
    const container = this.options.container;
    if (container instanceof HTMLElement) return container;
    if (typeof container === "string") {
      const found = document.querySelector<HTMLElement>(container);
      if (found) return found;
    }
    return getRoot();
  }

  private currentItems(): CommandPaletteItem[] {
    const items = this.options.items;
    return typeof items === "function" ? items() : items;
  }

  private applyQuery(query: string): void {
    const trimmed = query.trim();
    const custom = this.options.score;
    const matches: Match[] = [];

    for (const item of this.currentItems()) {
      if (custom) {
        const score = custom(item, trimmed);
        if (score !== null && score > 0) matches.push({ item, score, indices: [] });
        continue;
      }
      const haystack = [item.label, this.categoryText(item), item.keywords ?? ""].filter(Boolean).join(" ");
      const matched = fuzzyMatch(item.label, trimmed) ?? fuzzyMatch(haystack, trimmed);
      if (!matched) continue;
      // label 命中的高亮下标只在 label 上有效
      const inLabel = fuzzyMatch(item.label, trimmed);
      matches.push({ item, score: matched.score, indices: inLabel?.indices ?? [] });
    }

    // 空查询保持条目声明顺序（命令面板惯例：没输入就不该重排）
    if (trimmed) {
      matches.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        const categoryDiff = this.categoryText(a.item).localeCompare(this.categoryText(b.item));
        if (categoryDiff !== 0) return categoryDiff;
        return a.item.label.localeCompare(b.item.label);
      });
    }

    const limit = this.options.maxResults ?? 50;
    this.results = matches.slice(0, limit);
    this.activeIndex = this.results.length ? 0 : -1;
    this.render();
    this.emit("querychange", { query, results: this.getResults() });
  }

  private categoryText(item: CommandPaletteItem): string {
    const category = item.category;
    if (!category) return "";
    return Array.isArray(category) ? category.join(" › ") : category;
  }

  private render(): void {
    this.list.replaceChildren();

    if (!this.results.length) {
      const empty = document.createElement("div");
      empty.className = "lg-command-palette__empty";
      empty.textContent = this.options.emptyText ?? "没有匹配的命令";
      this.list.append(empty);
      this.input.removeAttribute("aria-activedescendant");
      return;
    }

    this.results.forEach((match, index) => {
      this.list.append(this.renderRow(match, index));
    });
    this.syncActive();
  }

  private renderRow(match: Match, index: number): HTMLElement {
    const item = match.item;
    const row = document.createElement("button");
    row.type = "button";
    row.className = "lg-command-palette__item";
    row.id = `${this.name}-item-${index}`;
    row.dataset.index = String(index);
    if (item.id) row.dataset.id = item.id;
    row.setAttribute("role", "option");
    row.setAttribute("aria-selected", "false");
    row.disabled = Boolean(item.disabled);
    for (const [key, value] of Object.entries(item.attrs ?? {})) row.setAttribute(key, value);

    const category = this.categoryText(item);
    if (category) {
      const badge = document.createElement("span");
      badge.className = "lg-command-palette__category";
      badge.textContent = category;
      row.append(badge);
    }

    if (item.icon) {
      const iconHost = document.createElement("span");
      iconHost.className = "lg-command-palette__icon";
      iconHost.dataset.icon = item.icon;
      row.append(iconHost);
    }

    const label = document.createElement("span");
    label.className = "lg-command-palette__label";
    this.appendHighlighted(label, item.label, match.indices);
    row.append(label);

    if (item.hint) {
      const hint = document.createElement("span");
      hint.className = "lg-command-palette__hint";
      hint.textContent = item.hint;
      row.append(hint);
    }

    if (item.shortcut) {
      const shortcut = document.createElement("span");
      shortcut.className = "lg-command-palette__shortcut";
      shortcut.textContent = item.shortcut;
      row.append(shortcut);
    }

    row.addEventListener("pointermove", () => this.setActive(index, false));
    row.addEventListener("click", () => this.run(item));
    return row;
  }

  /** 命中字符包一层 `__match`，其余按纯文本插入（不拼 HTML 字符串） */
  private appendHighlighted(host: HTMLElement, text: string, indices: number[]): void {
    if (!indices.length) {
      host.textContent = text;
      return;
    }
    const hits = new Set(indices);
    let buffer = "";
    const flush = () => {
      if (!buffer) return;
      host.append(document.createTextNode(buffer));
      buffer = "";
    };
    for (const [index, char] of [...text].entries()) {
      if (!hits.has(index)) {
        buffer += char;
        continue;
      }
      flush();
      const mark = document.createElement("span");
      mark.className = "lg-command-palette__match";
      mark.textContent = char;
      host.append(mark);
    }
    flush();
  }

  private setActive(index: number, scroll = true): void {
    if (index < 0 || index >= this.results.length) return;
    this.activeIndex = index;
    this.syncActive(scroll);
  }

  private syncActive(scroll = true): void {
    const rows = [...this.list.querySelectorAll<HTMLElement>(".lg-command-palette__item")];
    rows.forEach((row, index) => {
      const active = index === this.activeIndex;
      row.classList.toggle("is-active", active);
      row.setAttribute("aria-selected", String(active));
    });
    const activeRow = rows[this.activeIndex];
    if (!activeRow) {
      this.input.removeAttribute("aria-activedescendant");
      return;
    }
    this.input.setAttribute("aria-activedescendant", activeRow.id);
    // jsdom 没有实现 scrollIntoView
    if (scroll && typeof activeRow.scrollIntoView === "function") activeRow.scrollIntoView({ block: "nearest" });
  }

  private moveActive(step: number): void {
    if (!this.results.length) return;
    const next = Math.min(Math.max(this.activeIndex + step, 0), this.results.length - 1);
    this.setActive(next);
  }

  private handleKeyDown(event: KeyboardEvent): void {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        this.moveActive(1);
        break;
      case "ArrowUp":
        event.preventDefault();
        this.moveActive(-1);
        break;
      case "Home":
        if (this.input.value) return;
        event.preventDefault();
        this.setActive(0);
        break;
      case "End":
        if (this.input.value) return;
        event.preventDefault();
        this.setActive(this.results.length - 1);
        break;
      case "Enter":
        event.preventDefault();
        this.runActive();
        break;
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        this.close();
        break;
      default:
        break;
    }
  }

  private run(item: CommandPaletteItem): void {
    if (item.disabled) return;
    this.close();
    this.emit("run", item);
    this.options.onRun?.(item, this);
    item.run?.();
  }
}

export default CommandPalette;
