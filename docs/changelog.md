---
title: 更新日志
description: LiteGUI 版本变更
---

# 更新日志

## 1.2.0

容器化（Container）：

- 新增 `Container`（`.lg-container`）：主题作用域、13px / 18.85px 排版基线、页面级 reset、浮层宿主；
  `activate()` / `dispose()` 显式接管与恢复全局根，容器自带 `.lg-modal-backdrop`
- 主题 token 改为 `lg-theme-dark/light` mixin，锚点扩为 `:root` 与 `.lg-container[data-lg-theme]` 两类；
  删除 34 条祖先选择器覆盖，暗/亮容器可嵌套
- 新增 `--lg-line-height: 1.45`；Shadow DOM 下的亮色组件 token 恢复
- `Split` / `NumberField` 拖拽态写入最近容器（无容器时保留 body 回退）
- 新增 `@gausszhou/litegui-components/container` 子路径与 Container 文档页
- 文档站 demo 改用容器作用域；18 个示例应用全部迁移完成（逐个应用提交，截图逐应用回归）


## 1.1.0

工程改造：

- pnpm workspace：`packages/{core,components,elements,vue,tests}` + `apps/*`（18 个示例应用）
- 包目录改为 `packages/components`；包名最终为 `@gausszhou/litegui-components`（由 `@gausszhou/litegui` 改名）与 `@gausszhou/litegui-core`；`Inspector`、`Tree` 不再拆包，统一回到主包
- 产物从 `lib/` 改为各包 `dist/`；新增 ESLint、Typedoc API、size / verify-pack / pages 脚本
- 主包新增组件命名导出；`Inspector`、`Tree` 并入主包并恢复 `LiteGUI.Inspector/Tree`，UMD 仍为自包含单文件
- 修复二级菜单定位：与父项对齐、视口内自动翻转、清理旧子菜单
- Web Components 标签统一为 `lg-*`（如 `lg-button`、`lg-panel`），事件名仍为 `litegui-*`
- 新增 `@gausszhou/litegui-vue` Vue 3 绑定（Button / Checkbox / Slider / Panel / Dialog / Menu）
- 文档站改为每组件独立页：真实渲染 demo + 同源示例代码，`.lg-demo` 前缀样式隔离
- `Menu` / `ContextMenu` 新增 `container` 选项

新增通用 UI 原语（P0）：

- `Toast`、`Popover`、`PopupMenu`、`Modal`（含 `confirm` / `prompt`）、`NumberField`、`SliderRow`、`Icon` 注册表、`HistoryStore`
- `StatusBar` 新增 items API；`Split` 新增可拖拽分栏

新增 P1 组件：

- `PropertyPanel`（schema 驱动属性面板）、`ColorPicker` / `SwatchGrid`、`Toolbar` v2、`Outliner`
- `CanvasViewport`（2D 画布视口：平移、以光标为锚点缩放、适合窗口、overlay 插槽）；`ImageEditor` 改为它的薄封装
- `Modal` v2：`icon`、`footer`、`cardClassName`、`onMount`

示例应用迁移：

- 18 个应用中 16 个的菜单统一走 `PopupMenu`，6 个应用的模态框统一走 `Modal`
- 应用只保留包装签名与皮肤类，定位、键盘导航、焦点陷阱、栈式 Esc 由组件提供

## 1.0.1

测试与交互修复：

- Dragger 键盘/滚轮同步 `value`
- Tabs plus tab 插入修复
- Area merge 修复
- ContextMenu 子菜单引用
- htmlEncode/htmlDecode 兼容 jsdom
- 单元测试 120 个、覆盖率约 72.8%

## 1.0.0

- Inspector/Tree 拆分到 `@gausszhou/litegui-experimental`
- HTML 安全默认值、escapeHTML、Table allowHTML
- API 稳定性与弃用策略
- Playwright Chrome/Firefox
- 主包体积下降

## 0.2.0

- 主题 token 与亮/暗主题
- 基础可访问性
- 按组件导出
- VitePress 文档站

## 0.1.0

- 核心组件、core 抽取、构建与测试基线。

完整文件：[CHANGELOG.md](https://github.com/gausszhou/litegui/blob/master/CHANGELOG.md)
