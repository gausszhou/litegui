---
title: Modal
description: 轻量模态框
---

# Modal

轻量模态框（区别于窗口式 `Dialog`）：遮罩、栈式 Esc、焦点陷阱、页脚 actions，并提供 `confirm` / `prompt` 的 Promise 形式。

<ComponentDemo name="modal/basic" title="打开 / 确认 / 输入" height="170px" />

<<< @/demos/modal/basic.vue

## 用法

```ts
const modal = openModal({
  title: "导出设置",
  icon: exportIcon,                       // 标题左侧图标：SVG/HTML 字符串或元素
  body: formElement,
  actions: [
    { label: "取消" },
    { label: "导出", tone: "primary", action: () => exportAs(form) }
  ]
});

// 自定义页脚（如应用自己的按钮样式）与 actions 可共存：自定义内容在前
const form = openModal({
  title: "存储设置",
  cardClassName: "mc-modal",              // 皮肤只作用在卡片上
  body: "<p>…</p>",
  footer: "<button class=\"mc-btn\">取消</button><button class=\"mc-btn mc-btn--primary\">保存</button>",
  onMount: modal => bindFormEvents(modal.bodyElement)
});

const ok = await confirm("确定删除？", { tone: "danger", confirmLabel: "删除" });
const name = await prompt("工程名称", { value: "未命名" }); // 取消返回 null
```

## Options

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `title` / `subtitle` | `string` | — | 标题 / 副标题 |
| `icon` | `string \| HTMLElement` | — | 标题左侧图标 |
| `body` | `string \| HTMLElement` | — | 正文（字符串按 HTML） |
| `actions` | `ModalActionOptions[]` | — | 页脚按钮，`action` 返回 `false` 可阻止关闭 |
| `footer` | `string \| HTMLElement \| HTMLElement[]` | — | 自定义页脚内容，排在 `actions` 之前 |
| `width` | `number \| string` | `420` | 宽度 |
| `className` | `string` | — | 作用在遮罩层 `.lg-modal` |
| `cardClassName` | `string` | — | 作用在卡片 `.lg-modal__card`（应用皮肤常用落点） |
| `closable` / `closeOnBackdrop` / `closeOnEscape` | `boolean` | `true` | 关闭策略 |
| `initialFocus` | `HTMLElement` | 首个可聚焦控件 | 初始焦点 |
| `onMount` | `(modal) => void` | — | 内容挂载完成回调，便于绑定表单事件 |

## 方法与便捷函数

| 名称 | 说明 |
| --- | --- |
| `open()` / `close(reason?)` | 开关；`reason` 为 `escape` / `backdrop` / `action` / `manual` |
| `setTitle()` / `setIcon()` / `setBody()` / `setFooter()` / `addAction()` | 更新内容 |
| `openModal(options)` / `closeTopModal()` / `closeAllModals()` | 栈管理 |
| `confirm(message, options?)` → `Promise<boolean>` | 确认 |
| `prompt(message, options?)` → `Promise<string \| null>` | 输入 |

BEM：`.lg-modal__card`、`__header/__title/__subtitle/__close/__body/__footer/__action/__input`。
