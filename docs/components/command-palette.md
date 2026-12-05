---
title: CommandPalette
description: 命令面板：一键唤起、模糊搜索、键盘选择与运行
---

# CommandPalette

`CommandPalette` 是 `Ctrl+K` 那类**命令搜索引擎**：全屏浮层 + 一个输入框 + 一列结果，↑↓ 选择、回车运行、Esc 关闭。

它把命令面板里容易做错的部分收敛到一处：

- **模糊匹配**：子序列即可命中（`fmt` 能找到 `Format Document`），并给出分数与命中下标；
  连续命中、词首命中、开头命中加权，长文本轻微惩罚 —— 所以 `do` 会先给出 `Format Document` 而不是散落的匹配；
- **排序**：分数优先，其次分类、再次字母序；空查询时**保持条目声明顺序**，不乱重排；
- **键盘**：↑↓ 移动、Home/End 跳首尾、回车运行、Esc 关闭，`aria-activedescendant` 跟着活动行走；
- **条目可现算**：传函数则每次打开 / 查询时重新取，禁用态和标题都跟着当前文档状态；
- **命中高亮**：命中的字符包在 `__match` 里（用 `textContent` 拼，不拼 HTML 字符串）。

<ComponentDemo name="command-palette/basic" title="命令面板：模糊搜索 / 键盘选择 / 命中高亮" height="220px" />

<<< @/demos/command-palette/basic.vue

## 用法

```ts
import { CommandPalette } from "@gausszhou/litegui-components";

const palette = new CommandPalette({
  title: "命令",
  placeholder: "搜索命令…",
  // 函数形式：每次打开现算，禁用态跟着当前选中对象走
  items: () => [
    { id: "new", label: "New Document", category: ["File"], shortcut: "Ctrl+N", run: () => newDocument() },
    { id: "fmt", label: "Format Document", category: ["Edit"], shortcut: "Shift+Alt+F", run: () => format() },
    { id: "del", label: "Delete Layer", category: ["Layer"], disabled: !hasSelection(), run: () => removeLayer() }
  ],
  onRun: item => console.log("运行", item.label)
});

// 应用自己绑快捷键（组件不抢 Ctrl+K，避免面板之间互相打架）
window.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    palette.toggle();
  }
});
```

## API

### 构造选项

| 选项 | 类型 | 说明 |
| --- | --- | --- |
| `items` | `CommandPaletteItem[] \| () => CommandPaletteItem[]` | 命令集合，函数形式每次打开/查询现算 |
| `placeholder` | `string` | 输入框占位符 |
| `title` | `string` | 无障碍标签（`aria-label`） |
| `emptyText` | `string` | 无结果文案，默认「没有匹配的命令」 |
| `footer` | `string \| null` | 底部操作提示，默认「↑↓ 选择 · ↵ 运行 · Esc 关闭」，传 `null` 隐藏 |
| `maxResults` | `number` | 最多展示条数，默认 50 |
| `container` | `HTMLElement \| string` | 浮层挂载容器，默认 `getRoot()`（Container 作用域） |
| `className` | `string` | 根节点附加类名 |
| `score` | `(item, query) => number \| null` | 自定义排序；返回 >0 参与排序，`null` 表示不匹配 |
| `onRun` / `onOpen` / `onClose` | 回调 | 运行 / 打开 / 关闭 |

### 条目

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `label` | `string` | 主文本（高亮只作用在这里） |
| `category` | `string \| string[]` | 分类路径，渲染成「分类 › 命令」，也参与匹配 |
| `shortcut` / `hint` | `string` | 右侧快捷键 / 次要说明 |
| `icon` | `string` | 已注册图标名 |
| `keywords` | `string` | 额外参与匹配、不渲染（英文别名等） |
| `disabled` | `boolean` | 禁用行不可运行 |
| `attrs` | `Record<string, string>` | 结果行上的附加属性（测试钩子） |
| `run` | `() => void` | 回车 / 点击后执行 |

### 方法 / 属性

| 成员 | 说明 |
| --- | --- |
| `open(query?)` / `close()` / `toggle(query?)` | 打开（可预填查询）/ 关闭 / 切换 |
| `isOpen` / `query` | 是否打开 / 当前查询串 |
| `setItems(items)` / `refresh()` | 换命令集合 / 重新现算并重排当前结果 |
| `setQuery(query)` | 只换查询串 |
| `runActive()` | 运行当前高亮行 |
| `getResults()` / `getActiveItem()` | 当前结果 / 高亮条目 |
| `destroy()` | 移除浮层并清空监听 |

### 事件

| 事件 | 载荷 |
| --- | --- |
| `open` / `close` | `CommandPalette` |
| `run` | 被运行的条目 |
| `querychange` | `{ query, results }` |

## DOM 结构

```html
<div class="lg-command-palette" data-state="open">
  <div class="lg-command-palette__dialog" role="dialog" aria-modal="true" aria-label="命令">
    <div class="lg-command-palette__search">
      <span class="lg-command-palette__search-icon">…</span>
      <input class="lg-command-palette__input" role="combobox" aria-controls="…-list" aria-activedescendant="…-item-0" />
    </div>
    <div class="lg-command-palette__list" role="listbox">
      <button class="lg-command-palette__item is-active" role="option" aria-selected="true">
        <span class="lg-command-palette__category">File</span>
        <span class="lg-command-palette__label">New <span class="lg-command-palette__match">D</span>ocument</span>
        <span class="lg-command-palette__shortcut">Ctrl+N</span>
      </button>
    </div>
    <div class="lg-command-palette__footer">↑↓ 选择 · ↵ 运行 · Esc 关闭</div>
  </div>
</div>
```

关闭后整个浮层从 DOM 移除（不是 `display: none`）。

## 样式变量

```css
.lg-command-palette {
  --lg-command-palette-backdrop: rgba(0, 0, 0, 0.42);
  --lg-command-palette-bg: var(--lg-color-panel);
  --lg-command-palette-search-bg: var(--lg-color-header);
}
```

## 注意

- 组件**不绑定快捷键**。命令面板之间最容易打架的就是 `Ctrl+K`，让应用决定绑定哪个键、以及同一时间只开一个面板。
- 浮层默认挂到 `getRoot()`，因此放进 `Container` 作用域的应用里也能正确浮在容器之上。
- 命中高亮只覆盖 `label`；`category` / `keywords` 参与匹配但不渲染高亮。
- 自定义 `score` 时不再做内置高亮（组件拿不到命中下标），需要高亮就自己渲染。

## 已迁移的应用

`anicraft`（原 158 行本地 `CommandPalette` 实现，`Ctrl+K` 唤醒）已改用本组件。
