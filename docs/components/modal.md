---
title: Modal
description: 轻量模态框
---

# Modal

`Modal` 是轻量模态框（区别于窗口式的 `Dialog`）：遮罩、栈式 Esc、焦点陷阱、页脚 actions 都自带，
另有 `confirm()` / `prompt()` 两个 Promise 形式。

## 基础用法

`openModal(options)` = `new Modal(options).open()`，默认挂到 `document.body` 并用 `position: fixed` 铺满视口。

<ComponentDemo name="modal/basic" title="标题、正文与 actions" height="260px" />

`actions` 里的每一项都会渲染成页脚按钮；`action` 返回 `false` 可阻止关闭，`close` 决定是否关闭，
关闭原因会通过 `close` 事件抛出（`action` / `escape` / `backdrop` / `close-button` / `manual`）。

## 关闭策略

`closable` / `closeOnBackdrop` / `closeOnEscape` 三个开关决定怎么关；关闭原因会通过 `close` 事件抛出。

<ComponentDemo name="modal/closable" title="三种关闭方式" height="300px" />

## 自定义页脚

`footer` 是自定义页脚内容（字符串按 HTML 处理，数组按序追加），排在 `actions` 之前；
`initialFocus` 指定打开后的焦点元素，适合表单类弹窗。

<ComponentDemo name="modal/footer" title="footer 与 initialFocus" height="260px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | — | 遮罩层元素 id |
| `title` / `subtitle` | `string` | — | 标题 / 副标题 |
| `icon` | `string \| HTMLElement` | — | 标题左侧图标（SVG/HTML 字符串或元素） |
| `body` | `string \| HTMLElement` | — | 正文；字符串按 HTML 处理，表单请传元素 |
| `actions` | `ModalActionOptions[]` | — | 页脚按钮：`{ label, tone?, disabled?, close?, action? }` |
| `footer` | `string \| HTMLElement \| HTMLElement[]` | — | 自定义页脚内容，排在 `actions` 之前 |
| `width` | `number \| string` | `420` | 卡片宽度，数字按 px |
| `className` | `string` | — | 作用在遮罩层 `.lg-modal` 上的 class |
| `cardClassName` | `string` | — | 作用在卡片 `.lg-modal__card` 上的 class（应用皮肤常用落点） |
| `closable` | `boolean` | `true` | 显示右上角关闭按钮 |
| `closeOnBackdrop` / `closeOnEscape` | `boolean` | `true` | 点击遮罩 / Esc 关闭 |
| `container` | `HTMLElement` | `document.body` | 挂载容器 |
| `initialFocus` | `HTMLElement` | 首个可聚焦控件 | 打开后聚焦的元素 |
| `onMount` | `(modal: Modal) => void` | — | 内容挂载完成后的回调 |
| `onClose` | `(reason: string) => void` | — | 关闭回调，参数是关闭原因 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `open` | `Modal` | 打开后派发 |
| `close` | `string` | 关闭后派发，载荷为原因：`action` / `escape` / `backdrop` / `close-button` / `manual` |
| `action` | `ModalActionOptions` | 点击 `actions` 中的按钮后派发 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `card` | `HTMLElement` | 遮罩层（`.lg-modal`）/ 卡片（`.lg-modal__card`） |
| `headerElement` / `bodyElement` / `footerElement` | `HTMLElement` | 头 / 体 / 脚 |
| `titleElement` / `subtitleElement` / `iconElement` | `HTMLElement \| null` | 标题 / 副标题 / 图标（未渲染时为 `null`） |
| `isOpen` / `reason` | `boolean` / `string` | 是否打开 / 最近一次关闭原因 |
| `open()` | `() => this` | 挂载、入栈并聚焦 |
| `close(reason?)` | `(reason?: string) => this` | 关闭并从 DOM 移除 |
| `setTitle(title, subtitle?)` | `(title: string, subtitle?: string) => this` | 改标题（会补关闭按钮） |
| `setIcon(icon)` / `setBody(body)` / `setFooter(content)` / `addAction(action)` | — | 局部更新 |
| `openModal(options)` / `closeTopModal(reason?)` / `closeAllModals(reason?)` | 函数 | 栈管理 |
| `confirm(message, options?)` | `(message, options?) => Promise<boolean>` | 确认框 |
| `prompt(message, options?)` | `(message, options?) => Promise<string \| null>` | 输入框 |

### 函数

| 名称 | 说明 |
| --- | --- |
| `openModal(options)` | `new Modal(options).open()`，返回实例 |
| `closeTopModal(reason?)` / `closeAllModals(reason?)` | 关闭栈顶 / 全部 |
| `confirm(message, options?)` | 确认框，`Promise<boolean>`；取消为 `false` |
| `prompt(message, options?)` | 输入框，`Promise<string \| null>`；取消为 `null` |

```ts
const ok = await confirm("确定删除这 3 个图层？", { tone: "danger", confirmLabel: "删除" });
const name = await prompt("工程名称", { value: "未命名" }); // 取消 → null
```

`ConfirmOptions` 支持 `title` / `confirmLabel` / `cancelLabel` / `tone`（`primary` / `danger`）/ `width`，
`PromptOptions` 另加 `value` / `placeholder` / `multiline`。

### 键盘

Esc 关闭栈顶模态框；`Tab` / `Shift+Tab` 在卡片内循环（焦点陷阱），卡片没有可聚焦元素时焦点落到卡片本身。

### 可访问性

卡片带 `role="dialog"`、`aria-modal="true"` 与 `aria-labelledby`（指向标题）；关闭按钮有 `aria-label="Close"`，
图标容器 `aria-hidden="true"`；打开前记录焦点，关闭后归还。

### 样式钩子

BEM：`.lg-modal`、`__card`、`__header`、`__icon`、`__title`、`__subtitle`、`__close`、`__body`、`__footer`、
`__action [--primary/--danger]`、`__input`。
