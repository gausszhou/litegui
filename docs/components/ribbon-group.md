---
title: RibbonGroup
description: 功能区的一个组：标题、大/小按钮、堆叠、自定义控件与画廊弹层
---

# RibbonGroup

`RibbonGroup` 是功能区（ribbon）里的一个组：**标题 + 内容区**。内容区由若干「块」组成：

- 大按钮（图标在上、文字在下）、小按钮、只有图标的小按钮
- 竖排小按钮堆叠（Fluent 里 Clipboard / Slides 的形态）、多行小按钮
- 自定义控件（字号框、下拉框、样式缩略图……）
- 分隔线
- **画廊**（`RibbonGallery`）：大按钮 + 网格弹层，用来放主题缩略图、形状库、表格插入器这类内容

`collapsed` 时整组折成「标题 + 箭头」，点开在浮层里展开**同一份**内容——这就是窗口变窄时的溢出形态，
DOM 不重建，按钮状态也不丢。

deckcraft（770 行）与 wordcraft（523 行）的 `ribbon.ts` 各写了一套 `group/stack/large/small` 拼字符串的辅助函数，
现在这两层收敛到这里 —— **wordcraft 与 deckcraft 都已迁移**：
wordcraft 10 个标签页、约 90 个按钮，deckcraft 11 个标签页 + 标签栏；两边都保留各自的
`data-command` / `data-popup`（wordcraft）与 `data-action` / `data-menu`（deckcraft）分发契约，
deckcraft 的画廊继续用 HTML 字符串、以 `addContent()` 挂载（主题缩略图、画布预览属于域内容）。

<ComponentDemo name="ribbon-group/basic" title="功能区组：按钮 / 堆叠 / 自定义控件 / 画廊 / 折叠" height="240px" />

<<< @/demos/ribbon-group/basic.vue

## 用法

```ts
import { RibbonGroup } from "@gausszhou/litegui-components";

const clipboard = new RibbonGroup({ title: "剪贴板" });
clipboard.addButton({ label: "Paste", icon: "copy", command: "paste" });
clipboard.addStack([
  { label: "Cut", icon: "trash", command: "cut" },
  { label: "Copy", icon: "copy", command: "copy" }
]);
clipboard.appendTo(ribbonBody);
```

`command` / `popup` 会写到 `data-command` / `data-popup` 上，所以应用可以继续用事件委托：

```ts
ribbonBody.addEventListener("click", event => {
  const button = (event.target as HTMLElement).closest<HTMLElement>("[data-command]");
  if (button) run(button.dataset.command!);
});
```

画廊：

```ts
group.addGallery({
  label: "主题",
  icon: "color",
  columns: 3,
  items: [
    { id: "light", label: "Light", preview: "<span class='swatch'></span>" },
    { id: "dark", label: "Dark", active: true }
  ],
  onSelect: item => applyTheme(item.id)
});
```

需要完全自定义（表格尺寸选择器、SmartArt 面板）时用 `render()`：

```ts
group.addGallery({
  label: "表格",
  icon: "grid",
  render: () => buildTablePicker()   // 返回任意元素
});
```

## API

### RibbonGroup

| 成员 | 说明 |
| --- | --- |
| `new RibbonGroup({ title?, className?, bodyClassName?, collapsed?, align?, more?, container?, onMore? })` | `align: "center"` 让内容块垂直居中；`bodyClassName` 给内容区挂应用自己的多行/宽度规则；`more: true` 在右上角加箭头（派发 `more`）；`container` 指定折叠浮层的挂载点 |
| `addButton(options)` | 加一个按钮，返回 `RibbonButton` |
| `addStack(items)` | 竖排一组小按钮，同样支持混放元素 |
| `addRow(items, { className? })` | 横排一行；`items` 里可以混放按钮配置与现成元素（字号框、下拉组合框） |
| `addContent(el, { className? })` | 放入自定义控件，返回该元素 |
| `addSeparator()` | 分隔线 |
| `addGallery(options)` | 加一个画廊，返回 `RibbonGallery` |
| `setCollapsed(bool)` / `isCollapsed()` | 折叠 / 展开（折叠后点标题按钮打开浮层） |
| `toggleCollapsedPopover()` / `closeCollapsedPopover()` | 手动控制折叠浮层 |
| `appendTo(parent)` / `destroy()` | 挂载 / 清理 |

事件：`collapse`（`{ group, collapsed }`）、`more`（`{ group }`）。

### RibbonButton

| 选项 | 类型 | 说明 |
| --- | --- | --- |
| `label` / `title` | `string` | 文字与 tooltip |
| `icon` | `string` | 已注册的图标名，或一段内联 SVG（应用自己的 `icon()` 输出可直接传入；尺寸会被对齐） |
| `iconSize` | `number` | 默认 large 26 / small 16 / tiny 16 |
| `size` | `"large" \| "small" \| "tiny"` | 默认 `large` |
| `command` / `popup` | `string` | 写到 `data-command` / `data-popup` |
| `menu` | `boolean` | 显示下拉箭头 |
| `active` | `boolean` | 初始按下态，同时写 `.is-active` 与 `aria-pressed`（应用现有 CSS 契约直接可用） |
| `disabled` / `swatch` / `className` | | 禁用、颜色小方块、附加类名 |
| `attrs` | `Record<string, string>` | 额外 HTML 属性，用来保留应用自己的分发契约（如 `{ "data-action": "paste" }`），可与 `command` / `popup` 并存 |
| `onClick(button, event)` | | 也可以监听 `click` 事件 |

方法：`setActive()`、`setDisabled()`、`setLabel()`、`getActive()`。

### RibbonGallery

| 选项 | 说明 |
| --- | --- |
| `label` / `icon` / `title` / `size` | 触发按钮外观 |
| `items` | `{ id, label?, preview?, active?, disabled?, title? }[]`；`preview` 支持 HTML 字符串或元素 |
| `columns` / `width` | 网格列数（默认 4）/ 弹层宽度 |
| `render(gallery)` | 完全自定义弹层内容，返回元素 |
| `onSelect(item, gallery)` | 选中回调（`preview`/`render` 生成的元素内部交互由应用自己处理） |

方法：`open()` / `close()` / `toggle()` / `select(id)` / `isOpen` / `panelElement` / `gridElement`。
事件：`open`、`close`、`select`。弹层由 `Popover` 提供定位、外点关闭与 Esc。

## 主题

BEM：`.lg-ribbon-group`（`--collapsed` / `--open` / `--align-center`）、`__body`、`__title`、`__label`、
`__stack`、`__row`、`__separator`、`__collapsed`、`__more`；
按钮 `.lg-ribbon-button`（`--large` / `--small` / `--tiny` / `--active` / `--with-swatch` / `is-active`）、
`__icon`、`__label`、`__caret`、`__swatch`；画廊 `.lg-ribbon-gallery`、`__panel`、`__grid`、`__item`、`__label`。

颜色走 `--lg-ribbon-*`（回落到通用 token）：

```css
.lg-ribbon-group {
  --lg-ribbon-group-divider: rgba(0, 0, 0, 0.12);
  --lg-ribbon-hover: rgba(0, 0, 0, 0.06);
  --lg-ribbon-active: rgba(71, 114, 179, 0.16);
  --lg-ribbon-active-border: rgba(71, 114, 179, 0.5);
}
```

## 迁移示例

wordcraft 的 Home 页（复合组 + 普通组混排）：

```ts
const home = (): HTMLElement =>
  ribbon([
    group("Clipboard", g => {
      g.addButton(large("paste", "Paste", "paste", { caret: true, hint: "Ctrl+V" }));
      g.addStack([small("cut", "Cut", "cut"), small("copy", "Copy", "copy")]);
    }),
    group(
      "Font",
      g => {
        g.addRow([combo("font-family", "Aptos"), combo("font-size", "12"), ...tinyButtons], {
          className: "wc-fontgroup__row"
        });
      },
      { bodyClassName: "wc-fontgroup" }
    )
  ]);
```

按钮配置统一走一个 `build(size, icon, label, command, options)`：图标用应用自己的 `icon()`（内联 SVG），
`className` 保留应用原有的 `.wc-rbtn`，所以样式表与 e2e 选择器都不用重写。

## 注意

- 组件只管**一个组**，标签栏（Home / Insert / …）与「切 tab 换一组内容」仍由应用负责——两个 app 的标签栏
  都带着自己的视图状态，收进组件反而要把它的一部分状态搬出去。
- `is-active` 是给应用现有 CSS 用的：组件同时写 `lg-ribbon-button--active` 与 `is-active`，
  已迁移的应用无需改样式选择器。
- 折叠浮层里放的是**同一份** `body`（`append` 移动而非克隆），所以自定义控件里的输入值不会丢。
