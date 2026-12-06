---
title: Inspector 删除计划
description: 把 0.2 时代的 Inspector 从 1.2.x 废弃到 2.0 移除的完整盘点、清单与验收
---

# Inspector 删除计划

## 结论

`Inspector` 自 **1.2.0** 起进入废弃期，**计划在 2.0.0 移除**。三个示例应用（deckcraft / photocraft / figcraft）
的右侧面板已全部迁移到 [`PropertyPanel`](/components/property-panel)，仓库内不再有应用依赖它。

- 1.2.x / 1.3.x：只标记废弃、修阻塞性 bug，不新增能力；
- 1.3.x：已在 2026-12-06 补好 `<lg-property-panel>` / `<LiteGuiPropertyPanel>` 包装，包装层用户可直接迁移；
- 2.0.0：删除 `Inspector`、`<lg-inspector>`、`LiteGuiInspector` 与相关文档。

## 为什么删

- `Inspector.ts` 有 3051 行、整文件 `@ts-nocheck`，是上游 litegui.js 的 prototype 风格 API（`addString` / `addNumber` …）；
- 不参与覆盖率统计，文档站也没有独立页面，只有[实验性组件](/experimental)里的最小示例；
- 与 `PropertyPanel` 功能重叠：schema 驱动、完整类型、折叠 / 条件显示 / 过滤 / 双列 / 复位、change / commit 两段式语义；
- 每次动 `PropertyPanel` 或主题 token 都要在旧实现里再核对一遍，维护成本持续存在。

## 现状盘点

| 位置 | 内容 | 依赖 |
| --- | --- | --- |
| `packages/components/src/components/Inspector.ts` | 组件本体（3051 行，`@ts-nocheck`） | — |
| `packages/components/src/entries/inspector.ts` | `./inspector` 子路径入口 | — |
| `packages/components/src/index.ts` | 命名导出 + `LiteGUI.Inspector = Inspector` | 主入口 |
| `packages/components/src/litegui.ts` | `declare static Inspector` 类型声明 | 主入口 |
| `packages/components/src/styles/index.scss` | `@use "../components/Inspector"` | 样式包 |
| `packages/components/package.json` | `exports["./inspector"]` + `publishConfig.exports` | 包导出 |
| `packages/components/vite.config.ts` | `inspector` 构建入口 | 构建 |
| `packages/elements/src/elements/inspector.ts` | `<lg-inspector>` 自定义元素 | elements 包 |
| `packages/elements/src/define.ts` | `lg-inspector` 注册与类型 | elements 包 |
| `packages/vue/src/components/inspector.ts` | `LiteGuiInspector` 组件 | vue 包 |
| `packages/vue/src/index.ts` | `LiteGuiInspector` 导出 | vue 包 |
| `packages/tests/src/exports.test.ts` | 命名空间与渲染用例 | 单测 |
| `packages/tests/src/elements.test.ts` | `lg-inspector` 用例 | 单测 |
| `packages/tests/src/vue.test.ts` | `LiteGuiInspector` 用例 | 单测 |
| `docs/experimental.md` | 唯一说明页（用法 / 稳定性 / 迁移） | 文档 |
| `docs/api-stability.md`、`docs/migration.md`、`docs/packages.md`、`docs/web-components.md`、`docs/vue.md`、`docs/testing.md`、`docs/theming.md`、`docs/examples.md`、`docs/components.md`、`docs/components/box.md`、`docs/components/property-panel.md`、`docs/design/blender-ui.md` | 交叉引用 | 文档 |
| `docs/api/components/src/components/Inspector/**` | TypeDoc 生成物 | 文档 |

**仓库内应用零引用**：`apps/deckcraft/src/inspector.ts` 是 deckcraft 自己的面板模块（内部已用 `PropertyPanel`），与组件无关；
`grep -r "new Inspector\|LiteGUI.Inspector\|lg-inspector\|LiteGuiInspector" apps` 无结果。

## 兼容策略

1. **现在（1.2.x）**：在命名导出、`./inspector` 入口、`LiteGUI.Inspector` 类型声明上标 `@deprecated`，
   文档页顶部加废弃横幅；不打印运行时警告（避免所有旧应用控制台刷屏）。
2. **1.3.x（已完成）**：`packages/elements` 与 `packages/vue` 已提供 `<lg-property-panel>` / `LiteGuiPropertyPanel` 薄包装
   （JS 属性 `sections` / `values`，事件 `litegui-change` / `change` 等），包装层用户可以先迁移；
   2.0 删除旧组件时，未迁移的用户会直接看到 `PropertyPanel` 的 API。
3. **2.0.0**：按下方清单删除，`CHANGELOG` 标注 breaking change，`docs/migration.md` 增加 1.x → 2.0 一节。

## 删除清单（2.0）

### components

- [ ] 删除 `src/components/Inspector.ts`、`src/entries/inspector.ts`
- [ ] `src/index.ts`：去掉 `import { Inspector }`、`LiteGUI.Inspector = Inspector`、`export { Inspector }`
- [ ] `src/litegui.ts`：去掉 `InspectorComponent` 类型导入与 `declare static Inspector`
- [ ] `styles/index.scss`：去掉 `@use "../components/Inspector"`
- [ ] `package.json`：去掉 `exports["./inspector"]` 与 `publishConfig.exports["./inspector"]`
- [ ] `vite.config.ts`：去掉 `inspector` 入口

### elements / vue

- [ ] 删除 `packages/elements/src/elements/inspector.ts`，更新 `define.ts` 的注册表与类型导出
- [ ] 删除 `packages/vue/src/components/inspector.ts`，更新 `packages/vue/src/index.ts`
- [x] `PropertyPanel` 包装已补（`<lg-property-panel>` / `LiteGuiPropertyPanel`），2.0 删除时同步移除 `lg-inspector` / `LiteGuiInspector` 即可

### tests

- [ ] `exports.test.ts`：删掉 Inspector 的两条用例（保留 Tree）
- [ ] `elements.test.ts`：删掉 `lg-inspector` 块
- [ ] `vue.test.ts`：删掉 `LiteGuiInspector` 块
- [ ] 确认覆盖率不再包含 Inspector（当前已被排除）

### docs

- [ ] 删除 `docs/experimental.md` 或改写成「已无实验性组件」；同步侧栏、`docs/components.md`、`docs/api-stability.md`
- [ ] 清理上表列出的交叉引用
- [ ] `docs/migration.md` 增加 2.0 迁移一节（旧 API → `PropertyPanel` 字段对照）
- [ ] 重新生成 `docs/api`（`pnpm docs:api`），确认 Inspector 页面消失

### 验收

```bash
grep -rn "Inspector" packages/*/src apps/*/src docs --include="*.ts" --include="*.vue" --include="*.md" | grep -v PropertyPanel
pnpm typecheck && pnpm lint && pnpm test
pnpm build && pnpm verify-pack && pnpm verify-umd
pnpm docs:build
pnpm test:e2e
pnpm size   # 记录删除前后的包体积
```

零引用、全绿、包体积下降即完成；`CHANGELOG` 与迁移指南必须同批合入。

## 风险与对策

| 风险 | 对策 |
| --- | --- |
| 第三方直接 `import { Inspector }` 或 `LiteGUI.Inspector` | 2.0 主版本 + 迁移指南 + 废弃期至少一个 minor |
| 第三方用 `<lg-inspector>` / `LiteGuiInspector` | 1.3 已补 `<lg-property-panel>` / `LiteGuiPropertyPanel`，迁移指南给出属性 / 事件对照 |
| 文档站与 TypeDoc 的旧链接失效 | 删除时同步清交叉引用，`docs:build` + docs e2e 验证 |
| 主题 / 样式包里的 Inspector 专属规则残留 | 删除 `@use` 后跑 `pnpm docs:styles`，grep `inspector` 检查生成 CSS |
| 体积 / 覆盖率数字变化被误判为回归 | 用 `pnpm size` 与基线对比，在 PR 里贴出 before / after |

## 排期

| 版本 | 动作 |
| --- | --- |
| 1.2.x（当前） | `@deprecated` 标记 + 文档横幅 + 本计划 |
| 1.3.x（已完成） | elements / vue 的 `PropertyPanel` 包装（2026-12-06） |
| 2.0.0 | 按清单删除，发布 breaking change |

迁移写法见[实验性组件 → 迁移到 PropertyPanel](/experimental#迁移到-propertypanel)。
