/**
 * 顶部菜单的条目模型：File / Edit / View / Insert / Modify / Control / Window / Help。
 * 菜单栏本身已迁到组件 `MenuBar`，条目仍由 App 每次打开时现算（含勾选态）。
 */

export interface MenuEntry {
  label?: string;
  key?: string;
  checked?: boolean;
  disabled?: boolean;
  separator?: boolean;
  danger?: boolean;
  action?: () => void;
}

export interface MenuSpec {
  label: string;
  items: () => MenuEntry[];
}
