/**
 * 命令面板（Ctrl+K）：模糊搜索菜单命令，↑/↓ 选择、Enter 执行、Esc 关闭。
 * 与参考界面一致：结果行显示「分类 › 命令」与快捷键，底部给出操作提示。
 */
import { el } from "./ui";
import { icon } from "./icons";

export interface Command {
  /** 命令名，如 "Keyframe" */
  label: string;
  /** 分类路径，如 ["Insert", "Timeline"] */
  path: string[];
  key?: string;
  run: () => void;
}

export class CommandPalette {
  public root: HTMLElement;
  private input: HTMLInputElement;
  private list: HTMLElement;
  private commands: Command[] = [];
  private results: Command[] = [];
  private active = 0;
  private openFlag = false;

  constructor() {
    this.root = el("div", "ac-palette");
    this.root.hidden = true;
    this.root.innerHTML = `
      <div class="ac-palette__box" role="dialog" aria-label="Command palette">
        <div class="ac-palette__search">
          <span class="ac-palette__icon">${icon("search", 15)}</span>
          <input class="ac-palette__input" type="text" spellcheck="false" autocomplete="off" placeholder="Search commands" />
        </div>
        <div class="ac-palette__list" role="listbox"></div>
        <div class="ac-palette__foot">Up/Down choose <span>·</span> Enter run <span>·</span> Esc close</div>
      </div>
    `;
    document.body.appendChild(this.root);
    this.input = this.root.querySelector<HTMLInputElement>(".ac-palette__input")!;
    this.list = this.root.querySelector<HTMLElement>(".ac-palette__list")!;

    this.input.addEventListener("input", () => this.search(this.input.value));
    this.input.addEventListener("keydown", this.onKeyDown);
    this.root.addEventListener("pointerdown", event => {
      if (event.target === this.root) this.close();
    });
  }

  setCommands(commands: Command[]): void {
    this.commands = commands;
    if (this.openFlag) this.search(this.input.value);
  }

  isOpen(): boolean {
    return this.openFlag;
  }

  toggle(): void {
    if (this.openFlag) this.close();
    else this.open();
  }

  open(): void {
    this.openFlag = true;
    this.root.hidden = false;
    this.input.value = "";
    this.active = 0;
    this.search("");
    this.input.focus();
  }

  close(): void {
    this.openFlag = false;
    this.root.hidden = true;
  }

  private search(query: string): void {
    const needle = query.trim().toLowerCase();
    const terms = needle.split(/\s+/).filter(Boolean);
    this.results = this.commands
      .map(command => ({ command, score: scoreCommand(command, terms) }))
      .filter(entry => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 9)
      .map(entry => entry.command);
    this.active = Math.min(this.active, Math.max(0, this.results.length - 1));
    this.paint();
  }

  private paint(): void {
    this.list.innerHTML = "";
    if (this.results.length === 0) {
      this.list.appendChild(el("div", "ac-palette__empty", "No matching commands"));
      return;
    }
    this.results.forEach((command, index) => {
      const row = el("button", `ac-palette__item${index === this.active ? " is-active" : ""}`);
      row.type = "button";
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", String(index === this.active));
      const trail = [...command.path, command.label].join(" › ");
      row.appendChild(el("span", "ac-palette__label", trail));
      if (command.key) row.appendChild(el("span", "ac-palette__key", command.key));
      row.addEventListener("pointerenter", () => {
        this.active = index;
        this.paint();
      });
      row.addEventListener("click", () => this.run(index));
      this.list.appendChild(row);
    });
  }

  private run(index: number): void {
    const command = this.results[index];
    if (!command) return;
    this.close();
    command.run();
  }

  private onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.close();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      this.active = Math.min(this.results.length - 1, this.active + 1);
      this.paint();
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      this.active = Math.max(0, this.active - 1);
      this.paint();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      this.run(this.active);
    }
  };
}

function scoreCommand(command: Command, terms: string[]): number {
  if (terms.length === 0) return 1;
  const trail = [...command.path, command.label].join(" ").toLowerCase();
  let score = 0;
  for (const term of terms) {
    const index = trail.indexOf(term);
    if (index < 0) return 0;
    score += index === 0 ? 6 : 3;
    if (command.label.toLowerCase().startsWith(term)) score += 4;
  }
  return score;
}
