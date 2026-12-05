---
title: Dialog
description: 浮动 / 模态对话框
---

# Dialog

`Dialog` 是窗口式的浮动对话框：标题栏、按钮区、内容区、页脚各就各位，可拖拽、可缩放、可最小化。

## 基础用法

`parent` 决定挂载点：传了就构造时立即 append 并按父元素居中，不传则跟随全局根（`getRoot()`）。
`close` / `closable` 生成标题栏右侧的关闭按钮。

<ComponentDemo name="dialog/basic" title="可拖拽的浮动对话框" height="320px" />

`draggable` 绑在标题栏上，`resizable` 在右下角加调整手柄，`minWidth` / `minHeight` 限制最小尺寸。

## 页脚按钮

`buttons` 在构造时批量生成页脚按钮，`addButtonToFooter()` 可以事后追加；`close: true` 表示回调后关闭。

<ComponentDemo name="dialog/footer" title="buttons 与回调" height="280px" />

## 实例方法

`setTitle()` / `setSize()` / `center()` / `hide()` / `show()` / `close()` 都是同步的；
`close()` 会把根节点移出 DOM 并派发 `closed`。

<ComponentDemo name="dialog/methods" title="常用方法" height="280px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | — | 根元素 id |
| `title` | `string` | — | 标题栏文字；为空时标题栏隐藏 |
| `content` | `string` | — | 内容 HTML（按可信内容处理） |
| `width` / `height` | `number \| string` | `150` | 尺寸，数字按 px |
| `minWidth` / `minHeight` | `number` | `150` | 最小尺寸（px） |
| `close` / `closable` | `boolean` | `false` | 显示标题栏关闭按钮 |
| `draggable` / `resizable` | `boolean` | `false` | 可拖动 / 可缩放 |
| `minimize` | `boolean` | `false` | 显示最小化（及还原）按钮 |
| `hide` / `detachable` | `boolean` | `false` | 显示隐藏 / 分离按钮 |
| `fullscreen` / `fullcontent` | `boolean` | `false` | 内容区撑满对话框 |
| `scroll` | `boolean` | `false` | 内容区滚动 |
| `parent` | `HTMLElement \| string` | — | 挂载容器；传了就立即挂载并居中（等价于 `attach`） |
| `attach` | `boolean` | `false` | 挂到全局根并居中 |
| `buttons` | `ButtonsItemOptions[]` | — | 页脚按钮，`{ name, close?, callback?, size? }` |
| `className` | `string` | — | 追加到根元素上的 class |
| `onClose` | `() => void` | — | `close()` 后的回调（也可用 `on_close`） |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `shown` | `Dialog` | `show()` 之后 |
| `hidden` | `Dialog` | `hide()` 之后 |
| `closed` | `Dialog` | `close()` 之后 |
| `minimize` | `Dialog` | 最小化之后 |
| `maximize` | `Dialog` | 从最小化还原之后 |

旧写法保留：`on_show` / `on_hide` / `on_close` / `on_minimize` / `on_maximize` / `on_resize` 直接赋函数即可。

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLDivElement` | 根节点（`.lg-dialog`） |
| `header` / `buttons` / `content` / `footer` | `HTMLDivElement` | 标题栏 / 窗口按钮组 / 内容区 / 页脚 |
| `width` / `height` / `left` / `top` | `number \| string` | 初始尺寸与位置记录 |
| `isModal` / `minimized` / `maximized` | `boolean` | 状态位 |
| `add(component)` | `(component: LiteComponent) => void` | 往内容区追加组件 |
| `addButtonToFooter(name, options)` | `(name: string, options) => Button` | 追加页脚按钮 |
| `setTitle(title)` | `(title: string) => boolean` | 以 HTML 改写标题栏，返回是否成功 |
| `clear()` | `() => void` | 清空内容区 |
| `setSize(w, h)` | `(w: number, h: number) => void` | 改尺寸 |
| `setPosition(x, y)` / `setPositon(x, y)` | `(x: number, y: number) => void` | 改位置；`setPositon` 是历史拼写，两者等价 |
| `center()` | `() => void` | 相对父元素居中 |
| `show()` / `hide()` | `() => this` | 显示 / 隐藏 |
| `close()` | `() => void` | 关闭并从 DOM 移除 |
| `minimize()` / `maximize()` | `() => void` | 最小化 / 还原 |
| `makeModal()` | `() => void` | 设为模态：显示遮罩并挂到 `getModalBackground()`（缺省时退回 `document.body`） |
| `fadeIn(ms)` | `(time?: number) => void` | 淡入显示 |
| `dockTo(parent, dockType?)` | `(parent, "full" \| "left" \| "right" \| "top" \| "bottom") => void` | 停靠到父元素 |
| `adjustSize(margin?, skipTimeout?)` | `(margin?: number, skipTimeout?: boolean) => void` | 按内容自适应尺寸 |
| `highlight(ms?)` | `(time?: number) => void` | 短暂描边高亮 |
| `getDialogById(id)` | `(id: string) => Dialog \| null` | 在当前实例列表里按 id 找 |
| `Dialog.getDialog(id)` / `Dialog.showAll()` / `Dialog.hideAll()` / `Dialog.closeAll()` | 静态方法 | 批量操作实例列表 |

### 可访问性

根节点带 `role="dialog"` 与 `aria-labelledby`（指向标题栏），`makeModal()` 时补 `aria-modal="true"`，
并且根节点 `tabIndex=-1` 以便程序化聚焦。Esc 关闭与焦点陷阱没有内置，需要时自行绑定。
