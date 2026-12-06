---
title: NodeEditor 删除计划
description: 把旧节点画布 NodeEditor 从 1.2.x 废弃到 2.0 移除的盘点、清单与验收
---

# NodeEditor 删除计划

## 结论

`NodeEditor` 自 **1.2.0** 起进入废弃期，**计划在 2.0.0 移除**；替代品是 [`NodeGraph`](/components/node-graph)
（`NodeEditor` v2：内建平移 / 缩放 / 网格、`renderBody` 自定义节点、右键与搜索只暴露数据）。

- blender 的 Shading / Compositing / Geometry Nodes 三处节点工作区已迁移到 `NodeGraph`（2026-12-06）；
- 仓库内**零应用引用** `NodeEditor`，也没有任何示例应用再用 `<lg-node-editor>` / `LiteGuiNodeEditor`；
- 1.2.x：只标废弃、修阻塞性 bug，不新增能力；2.0.0 按清单删除。

> 与 [`Inspector`](/design/inspector-removal) 的区别：`NodeEditor` **没有** `LiteGUI.NodeEditor` 静态成员，
> 兼容面只有命名导出、`./node-editor` 子路径、elements / vue 包装与样式变量。

## 为什么删

- 与 `NodeGraph` 功能重叠：节点、端口、连线、选中、`change` / `select` 事件都在 v2 里，且 v2 有 19 条单测与独立文档页；
- `NodeGraph.scss` 里大量主题变量靠 `var(--lg-node-graph-*, var(--lg-node-editor-*, …))` 回落到旧 token，
  旧组件不删，这些 fallback 就永远不能清理，主题文档也要同时维护两套名字；
- 没有独立文档页，只在 TypeDoc 与包装层表格里出现，用户实际看到的是 `NodeGraph`；
- 维护成本：任何端口 / 连线 / 主题改动都要在 v1 / v2 两份实现里同步。

## 现状盘点

### components

| 位置 | 内容 | 删除动作 |
| --- | --- | --- |
| `packages/components/src/components/NodeEditor.ts` | 组件本体（429 行） | 删除文件 |
| `packages/components/src/components/NodeEditor.scss` | `.lg-node-editor*` 与 `--lg-node-editor-*` | 删除文件 |
| `packages/components/src/entries/node-editor.ts` | `./node-editor` 子路径入口 | 删除文件 |
| `packages/components/src/index.ts` | 命名导出 `NodeEditor` + 4 个类型导出（无静态成员） | 去掉两行 export |
| `packages/components/src/styles/index.scss` | `@use "../components/NodeEditor"` | 去掉该行 |
| `packages/components/package.json` | `exports["./node-editor"]` + `publishConfig.exports` | 两处都删 |
| `packages/components/vite.config.ts` | `node-editor` 构建入口 | 去掉该入口 |
| `packages/components/src/components/NodeGraph.scss` | 约 10 处 `var(--lg-node-graph-*, var(--lg-node-editor-*, …))` | 去掉第二层 fallback |

### elements

| 位置 | 内容 | 删除动作 |
| --- | --- | --- |
| `packages/elements/src/elements/node-editor.ts` | `<lg-node-editor>`（`nodes` / `links` / `readonly` / `select()`） | 删除文件 |
| `packages/elements/src/define.ts` | import、注册表项与 `HTMLElementTagNameMap` | 去掉三处 |
| `packages/elements/src/index.ts` | `export * from "./elements/node-editor"` | 去掉该行 |
| `packages/elements/package.json` | `exports["./node-editor"]` + `publishConfig.exports` | 两处都删 |
| `packages/elements/vite.config.ts` | `node-editor` 构建入口 | 去掉该入口 |
| `packages/elements/README.md` | 组件表与「属性不回写」说明 | 删掉对应行 |
| `packages/elements/src/styles/generated/elements.css` | 由样式构建生成 | 删除后重新 `pnpm elements:styles` |

### vue

| 位置 | 内容 | 删除动作 |
| --- | --- | --- |
| `packages/vue/src/components/node-editor.ts` | `LiteGuiNodeEditor` | 删除文件 |
| `packages/vue/src/index.ts` | import、`export *`、组件注册表 | 去掉三处 |
| `packages/vue/package.json` | `exports["./node-editor"]` + `publishConfig.exports` | 两处都删 |
| `packages/vue/vite.config.ts` | `node-editor` 构建入口 | 去掉该入口 |

### tests

| 位置 | 内容 | 删除动作 |
| --- | --- | --- |
| `packages/tests/src/workspace-components.test.ts` | `describe("NodeEditor")` 块 | 删除 |
| `packages/tests/src/elements.test.ts` | `lg-node-editor` 用例；注册表数量断言 **30** | 删用例并把 30 → 29 |
| `packages/tests/src/vue.test.ts` | `LiteGuiNodeEditor` 用例与注册表断言 **29** | 删用例并把 29 → 28 |

### docs

| 位置 | 内容 | 删除动作 |
| --- | --- | --- |
| `docs/components/node-graph.md` | 「`NodeEditor` 仍在」说明 | 改成已删除 / 迁移说明 |
| `docs/vue.md` | `<LiteGuiNodeEditor>` 示例与 props 表 | 删除 |
| `docs/web-components.md` | `<lg-node-editor>` 表格、示例与回写说明 | 删除 |
| `docs/theming.md` | `--lg-node-editor-*` token 行 | 删除，保留 `--lg-node-graph-*` |
| `docs/design/inspector-removal.md` | 无直接引用；本页与之并列 | — |
| `docs/api/components/src/components/NodeEditor/**` | TypeDoc 生成物 | 重新 `pnpm docs:api` |

**零引用核对**（当前结果均为空）：

```bash
git grep -n "new NodeEditor\|LiteGuiNodeEditor\|lg-node-editor" -- apps packages/elements/src packages/vue/src
git grep -n "NodeEditor" -- packages/tests/src/exports.test.ts
```

> blender 里的 `mountNodeEditor()` / `initNodeEditors()` / `#node-editor-slot` 是迁移前的命名残留，
> DOM 与实例都已是 `NodeGraph`（`.lg-node-graph__*`），不在删除清单内。

## 兼容策略

1. **现在（1.2.x）**：`NodeEditor` 类与命名导出标 `@deprecated`，指向 `NodeGraph` 与本计划；不打印运行时警告。
   文档 `NodeGraph` 页顶部说明「新代码用 `NodeGraph`」。
2. **1.3.x（已完成，2026-12-07）**：补 `<lg-node-graph>` / `LiteGuiNodeGraph` 薄包装
   （`nodes` / `links` / `renderBody`、`litegui-change` / `litegui-select` / `litegui-contextmenu`，
   vue 侧支持 `v-model:nodes` / `v-model:links`），包装层用户已有一条不写 DOM 的迁移路径。
3. **2.0.0**：按下方清单删除，`CHANGELOG` 标注 breaking change，`docs/migration.md` 增加 1.x → 2.0 一节。

## 删除清单（2.0）

### components

- [ ] 删除 `src/components/NodeEditor.ts`、`src/components/NodeEditor.scss`、`src/entries/node-editor.ts`
- [ ] `src/index.ts`：去掉 `NodeEditor` 命名导出与类型导出
- [ ] `src/styles/index.scss`：去掉 `@use "../components/NodeEditor"`
- [ ] `package.json` / `vite.config.ts`：去掉 `./node-editor` 导出与构建入口
- [ ] `NodeGraph.scss`：把 `var(--lg-node-graph-x, var(--lg-node-editor-x, default))` 收敛为
      `var(--lg-node-graph-x, default)`

### elements / vue

- [ ] 删除 elements / vue 的 `node-editor` 文件、导出、构建入口与 README 行
- [x] 已补 `<lg-node-graph>` / `LiteGuiNodeGraph` 包装（2026-12-07）

### tests

- [ ] 删除 `workspace-components.test.ts` 的 `NodeEditor` 块、elements / vue 的包装用例
- [ ] 注册表数量：elements 30 → 29、vue 29 → 28

### docs

- [ ] 清理 `node-graph.md`、`vue.md`、`web-components.md`、`theming.md` 的旧引用
- [ ] `docs/migration.md` 增加 1.x → 2.0 迁移一节（`NodeEditorNode` → `NodeGraphNode`、事件对照）
- [ ] 重新生成 `docs/api`，确认 NodeEditor 页面消失

### 验收

```bash
git grep -n "NodeEditor\|node-editor" -- ':!CHANGELOG.md' ':!ROADMAP.md' ':!docs/api'
pnpm typecheck && pnpm lint && pnpm test
pnpm build && pnpm verify-pack && pnpm verify-umd
pnpm elements:styles && pnpm docs:styles && pnpm docs:build
pnpm test:e2e
pnpm size   # 记录删除前后的包体积
```

## 风险与对策

| 风险 | 对策 |
| --- | --- |
| 第三方直接 `import { NodeEditor }` 或用 `./node-editor` | 2.0 主版本 + 迁移指南 + 至少一个 minor 的废弃期 |
| 第三方用 `<lg-node-editor>` / `LiteGuiNodeEditor` | 1.3 已补 NodeGraph 包装（2026-12-07），迁移指南给出属性 / 事件对照 |
| `NodeGraph` 依赖旧 token fallback，删除样式后主题变化 | 删除前先把 fallback 收敛成 `--lg-node-graph-*`，并在主题文档里只保留新名字 |
| TypeDoc / 文档站旧链接失效 | 删除时同步清交叉引用，`docs:build` + docs e2e 验证 |
| 体积 / 覆盖率数字变化被误判为回归 | 用 `pnpm size` 与基线对比，在 PR 里贴 before / after |

## 排期

| 版本 | 动作 |
| --- | --- |
| 1.2.x（当前） | `@deprecated` 标记 + 本计划 + 文档说明 |
| 1.3.x（建议） | `<lg-node-graph>` / `LiteGuiNodeGraph` 包装（可选） |
| 2.0.0 | 按清单删除，发布 breaking change |

迁移写法见 [`NodeGraph`](/components/node-graph)。
