/**
 * HistoryStore — 泛型快照式撤销/重做栈。
 *
 * 只负责“什么时候记录、回退到哪一版”，不关心快照内容；
 * 应用通过 `snapshot` / `restore` 适配自己的文档模型（JSON、命令对象、画布状态等）。
 *
 * ```ts
 * const history = new HistoryStore<Doc>({
 *   snapshot: () => structuredClone(doc),
 *   restore: (s) => { doc = s; render(); },
 *   limit: 100
 * });
 * history.reset("初始");            // 记录基线
 * history.push("移动图层");         // 记录一次操作
 * history.undo();                  // 回到上一版
 * ```
 */

export interface HistoryEntry {
  /** 操作标签（菜单里显示为“撤销 移动图层”） */
  label: string;
  /** 在栈中的下标 */
  index: number;
  /** 记录时间（毫秒时间戳） */
  timestamp: number;
}

export interface HistoryStoreOptions<T> {
  /** 捕获当前状态 */
  snapshot: () => T;
  /** 应用某个状态 */
  restore: (state: T) => void;
  /** 最多保留的快照数（含基线），默认 100 */
  limit?: number;
  /** 判断两份快照是否相同，默认引用比较（不深比较） */
  equals?: (a: T, b: T) => boolean;
}

export class HistoryStore<T> {
  private readonly options: HistoryStoreOptions<T>;
  private readonly limit: number;
  private readonly equals: (a: T, b: T) => boolean;
  private states: T[] = [];
  private labels: string[] = [];
  private times: number[] = [];
  private cursor = -1;

  constructor(options: HistoryStoreOptions<T>) {
    if (!options || typeof options.snapshot !== "function" || typeof options.restore !== "function") {
      throw new Error("HistoryStore requires snapshot() and restore()");
    }
    this.options = options;
    this.limit = Math.max(2, options.limit ?? 100);
    this.equals = options.equals ?? ((a, b) => a === b);
  }

  /** 是否还能撤销 */
  get canUndo(): boolean {
    return this.cursor > 0;
  }

  /** 是否还能重做 */
  get canRedo(): boolean {
    return this.cursor >= 0 && this.cursor < this.states.length - 1;
  }

  /** 当前所处的快照下标（无快照时为 -1） */
  get index(): number {
    return this.cursor;
  }

  /** 已记录的快照数量 */
  get length(): number {
    return this.states.length;
  }

  /** 记录基线并清空历史 */
  reset(label = "初始状态"): this {
    this.states = [this.options.snapshot()];
    this.labels = [label];
    this.times = [Date.now()];
    this.cursor = 0;
    return this;
  }

  /**
   * 记录一次新状态。
   *
   * @param label 操作标签，用于菜单/历史面板展示
   * @returns 是否真的入栈（与当前状态相同则跳过，返回 false）
   */
  push(label = "操作"): boolean {
    const state = this.options.snapshot();
    if (this.cursor >= 0 && this.equals(this.states[this.cursor], state)) return false;

    // 在历史中间记录新操作时，丢弃可重做分支
    if (this.cursor < this.states.length - 1) {
      this.states = this.states.slice(0, this.cursor + 1);
      this.labels = this.labels.slice(0, this.cursor + 1);
      this.times = this.times.slice(0, this.cursor + 1);
    }

    this.states.push(state);
    this.labels.push(label);
    this.times.push(Date.now());
    // 超出上限时丢弃最旧的快照（保留至少一条可回退路径）
    while (this.states.length > this.limit) {
      this.states.shift();
      this.labels.shift();
      this.times.shift();
    }
    this.cursor = this.states.length - 1;
    return true;
  }

  /**
   * 用当前状态替换栈顶，不新增历史条目。
   *
   * 适合拖拽/连续输入：dragstart 时 `push`，dragmove 期间反复 `replaceTop`，
   * dragend 再补一次 `push` 或直接结束。
   */
  replaceTop(label?: string): this {
    if (this.cursor < 0) return this.reset(label);
    this.states[this.cursor] = this.options.snapshot();
    this.times[this.cursor] = Date.now();
    if (label !== undefined) this.labels[this.cursor] = label;
    return this;
  }

  /** 回退一步 */
  undo(): boolean {
    if (!this.canUndo) return false;
    this.cursor -= 1;
    this.options.restore(this.states[this.cursor]);
    return true;
  }

  /** 前进一步 */
  redo(): boolean {
    if (!this.canRedo) return false;
    this.cursor += 1;
    this.options.restore(this.states[this.cursor]);
    return true;
  }

  /** 跳到指定快照（历史面板点选） */
  jump(index: number): boolean {
    if (!Number.isInteger(index) || index < 0 || index >= this.states.length) return false;
    if (index === this.cursor) return false;
    this.cursor = index;
    this.options.restore(this.states[this.cursor]);
    return true;
  }

  /** 历史条目（由旧到新） */
  entries(): HistoryEntry[] {
    return this.states.map((_, index) => ({
      label: this.labels[index] ?? "",
      index,
      timestamp: this.times[index] ?? 0
    }));
  }

  /** 当前栈顶标签 */
  get label(): string {
    return this.cursor >= 0 ? this.labels[this.cursor] ?? "" : "";
  }

  /** 清空历史（不影响文档） */
  clear(): this {
    this.states = [];
    this.labels = [];
    this.times = [];
    this.cursor = -1;
    return this;
  }
}

export default HistoryStore;