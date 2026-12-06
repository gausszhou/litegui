# LiteGUI 项目介绍与路线图

> 基线：`master@a7c800f`（2026-12-02）
> 上游项目：[jagenjo/litegui.js](https://github.com/jagenjo/litegui.js)（MIT）
> 本文同时记录项目现状、问题判断和 12 周路线图，不是 API 文档。

## 0. 结论先行

LiteGUI 是一个**无框架、原生 DOM + TypeScript 的桌面风格 Web UI 组件库**，面向编辑器、调试器、工具台这类需要菜单、面板、分栏、对话框、属性检查器、树和表格的应用。

代码量不大，但当前处在**重构中断状态**：

- `develop` 保存了最完整的代码（19 个导出组件，约 10k 行 TS），但 `tsc` 有 **1192 个错误**，`npm run build` 无法通过。
- 多个核心路径有**已确认的运行时回归**：`Dialog.show()` 为空、`Button` 不触发 `click` 事件、`EventMitter` 使用全局单例、`Checkbox`/`Dragger` 没有挂载 DOM、`Table` 字符串列表头失效。
- 发布链路是断的：`package.json` 的 `exports` 指向构建永远不会产出的文件，没有 `.d.ts`，没有 LICENSE。
- 没有测试、CI、Lint、API 文档；锁文件被 `.gitignore` 忽略。

因此路线图的第一原则不是“继续加组件”，而是：

> **先救活基线，再收窄范围，然后把核心做深，最后发布。**

v0.1 只承诺 **12 个核心组件**；`Inspector`、`Tree`、`ContextMenu` 等大组件先标记为 experimental，等核心稳定后再逐个转正。

### 0.1 实施进度

- [x] **Phase 0（2026-11-27）**：绿色基线
  - 依赖可安装，`package-lock.json` 入库
  - `tsc --noEmit` 0 错误（Inspector/Tree/ContextMenu 临时 `@ts-nocheck`）
  - Vitest + jsdom：9 个测试文件、30 个用例通过
  - `npm run build` 通过，产出 `lib/litegui.esm.js`、`lib/litegui.umd.cjs`、`lib/litegui.css`、`lib/types`
  - `npm pack` 产物可在临时项目安装并 import
  - 核心修复：EventMitter 实例化、Dialog、Button、Checkbox、Dragger、Table、Tabs、LiteGUI.bind/createMenu
  - demo/editor 冒烟测试通过
  - 补充 MIT LICENSE、README 状态表、GitHub Actions CI
- [x] **Phase 1（2026-11-27）**：核心组件验收与 v0.1.0
  - 抽取 `src/core/`，面板/表格/输入/布局/对话框等不再依赖入口
  - Panel、Slider、List、Menu、Area、Split、Console、ComplexList 验收修复
  - 18 个测试文件、62 个用例通过
  - Getting Started 与示例文档、CHANGELOG、0.1.0 版本号
  - Inspector/Tree/ContextMenu 明确标记 experimental
- [x] **Phase 2（2026-11-27）**：主题、可访问性、文档站与 v0.2.0
  - 主题 token、亮/暗主题、`setTheme` API
  - 核心组件基础 ARIA 与键盘操作
  - 13 个按组件 ESM 入口与 `exports` 子路径
  - VitePress 文档站与 GitHub Pages 部署工作流
  - 视觉回归/完整浏览器矩阵顺延到 Phase 3
- [x] **Phase 3（2026-11-27）**：安全、性能、API 治理与 v1.0.0（后续 1.0.1 补齐测试）
  - [x] 安全：`escapeHTML`、Table 默认纯文本、Menu 标签文本化
  - [x] 性能：Table 1000 行基准、Dialog/Panel 生命周期泄漏检查
  - [x] API 稳定性与弃用文档、`deprecate` 一次性告警
  - [x] Playwright Chrome + Firefox 页面/主题测试
  - [x] Inspector/Tree 拆分到 `litegui/experimental`，主入口移除
  - [x] ContextMenu 移除 `@ts-nocheck`
  - [x] v1.0.0 冻结与发布
  - 视觉截图基线与 WebKit 矩阵列入 post-1.0 backlog
- [x] **Phase 4（2026-11-27）**：monorepo 化
  - pnpm workspace：`packages/{core,litegui,tests}` + `apps/{demo,editor}`
  - 包名 `@gausszhou/litegui-components`、`@gausszhou/litegui-core`，`publishConfig` 切换 `src`/`dist`
  - `Inspector`、`Tree` 不单独拆包：并入 `@gausszhou/litegui-components`，恢复 `LiteGUI.Inspector/Tree` 静态成员与 `./inspector`、`./tree` 子路径
  - 只保留“API 标记 experimental”的稳定性约定，不再维护独立包
  - ESM 外置 core（单一实例），UMD 保持自包含单文件
  - ESLint flat config、Typedoc API、size / verify-umd / verify-pack / pages:build 脚本
  - CI：lint → typecheck → test → coverage → build → size → verify → e2e → docs，master 通过后发布 gh-pages
- [x] **Phase 5（2026-11-29）**：App 反哺的通用 UI 原语（P0）
  - 盘点 18 个示例应用（TS 124k + CSS 43k 行）：仅 `HeaderBar`（14/18）、`StatusBar`（7/18）被广泛采用，`Inspector`/`Table`/`Menu`/`Split`/`List` 等 0 使用
  - 重复实现：15 个应用各自写弹出菜单、11 个各写模态框、11 个各写 toast、17 份 `icons.ts`（1,977 行）、12 份 `ui.ts` 工具层
  - P0 新增：`Toast`、`Popover`、`PopupMenu`、`Modal`（含 `confirm`/`prompt`）、`NumberField`、`SliderRow`、`Icon` 注册表、`HistoryStore`
  - P0 扩展：`StatusBar` items API、`Split` 可拖拽分栏（原有百分比布局保持兼容）
  - 每个新组件带 Vitest 用例与独立文档页；详见 [§10](#10-app-反哺与通用-ui-原语p0p2)

- [x] **Phase 6（2026-11-30）**：P1 起步 —— `PropertyPanel`
  - schema 驱动属性面板：Section/Field 模型，number/slider/color/select/toggle/text/textarea/vector/readonly/custom 十类字段
  - 折叠分组、条件显示、过滤、双列布局、字段复位、change/commit 两段式、`setValues`/`updateField`
  - 18 个单元测试、独立文档页与 live demo；画廊 26 个入口
- [x] **Phase 7（2026-11-30）**：P1 —— `ColorPicker` / `SwatchGrid`
  - 取色浮层（hex/最近使用/分组色板/系统取色器入口）+ 独立色板网格
  - 只输出 `#rrggbb`，CMYK/专色模型留在应用；13 个单元测试；画廊 27 个入口
- [x] **Phase 8（2026-11-30）**：P1 —— `Toolbar` v2
  - 分组 + 分隔线、`toggle`/`button`/`dropdown` 三类工具、禁用/角标/尺寸档位、`updateTool` 增量更新
  - 可选溢出收纳（默认关闭，避免影响依赖精确工具数的应用）；1.0 用法完全兼容
  - 16 个单元测试；新增文档页（此前 Toolbar 无文档）；画廊 28 个入口
- [x] **Phase 9（2026-11-30）**：P1 —— `Outliner`（图层 / 对象树）
  - 缩进层级、展开折叠、图标或 20×20 缩略图、行内开关（可见/锁定可配）、单选/多选/无选择
  - 双击重命名、过滤（保留祖先链）、可选拖拽重排、完整键盘导航
  - 21 个单元测试；文档页 + live demo；画廊 29 个入口
- [x] **Phase 10（2026-11-30）**：应用迁移第二批（lightcraft / materialcraft / texturecraft）
  - 三个应用的弹出菜单改为 `PopupMenu`（保留 app 侧 `MenuItemSpec`/`MenuEntry` 签名，调用点零改动）
  - `toast()` 改为 `ToastHost`（保留 app 类名做皮肤）
  - `PopupMenu` 的 `className` 现在同时作用于浮层与菜单根，便于一次性接管外框 + 条目皮肤
  - 顺带删除 texturecraft 里永远匹配不到的浅色菜单覆盖
  - 19 个应用 e2e 全部通过；materialcraft / texturecraft 的菜单选择器同步更新
- [x] **Phase 11（2026-12-01）**：应用迁移第三批（pdfcraft / figcraft / deckcraft）
  - 三个应用的弹出菜单与 toast 全部切到 `PopupMenu` / `ToastHost`
  - `PopupMenuItem` 新增 `hint`（标签后的次要说明），承接 pdfcraft 与 deckcraft 的 hint/sublabel
  - deckcraft 的 `closeSurface()` / `isSurfaceOpen()` 现在同时管理菜单与弹出面板
  - 累计 8 个应用在用新组件（vscode / anicraft / lightcraft / materialcraft / texturecraft / pdfcraft / figcraft / deckcraft）
- [x] **Phase 12（2026-12-01）**：应用迁移第四批（vectorcraft / designcraft）
  - vectorcraft：`buildMenu` / `positionMenu` 换成 `createMenu`（返回 `PopupMenu`），
    外点/Esc 关闭后通过 `menu.on("close")` 回写 app 侧锚点高亮状态
  - designcraft：`openPopover` → `PopupMenu`，`toast` → `ToastHost`
  - `PopupMenuItem` 新增 `attrs`（透传到菜单行元素），vectorcraft 用它保留 `data-command` 测试钩子
  - 累计 10 个应用在用新组件
- [x] **Phase 13（2026-12-01）**：应用迁移第五批（effectcraft / wordcraft）
  - effectcraft：`toggleMenu` / `openAddLayerPop` → `PopupMenu`（移除重复的委托点击分支），`toast` → `ToastHost`
  - wordcraft：`openPopup` → `PopupMenu`（保留 `data-command`/`data-value` 与锚点高亮），`toast` → `ToastHost`
  - `PopupMenuItem` 新增 `swatch`（行首色块）与 `checkPosition`（勾选标记前置/后置）
  - 累计 12 个应用在用新组件（18 个应用中的 2/3）
- [x] **Phase 14（2026-12-02）**：应用迁移第六批（gridcraft）
  - `menu.ts`（205 行，含表头/色板/子菜单/sticky）整体改为委托 `PopupMenu`；
    `initMenus()` 变空实现（外点/Esc/resize 由组件负责）
  - `PopupMenuItem` 新增 `swatchGrid`（多列色块网格 + onSelect），承接 GridCraft 的填充/边框色板
  - **菜单/浮层迁移至此全部完成**：13 个应用（含改造前的 vscode / anicraft 试点）
- [x] **Phase 15（2026-12-02）**：应用迁移第七批（blender / photocraft / cadcraft / filmcraft / soundcraft）
  - 五个应用的 popup 菜单全部改为 `PopupMenu`；filmcraft 的 toast 同时迁移到 `ToastHost`
  - **菜单迁移收口**：`PopupMenu` 覆盖 15 / 18 个应用；剩余 vscode 的 flyout（自研键盘导航 + 多锚点定位，200+ 行）留作独立改造
- [x] **Phase 16（2026-12-02）**：vscode flyout 迁移，菜单迁移全部完成
  - `.app-menu-flyout` → `PopupMenu`：5 种锚点定位改为 `placement` 映射 + `.app-flyout--*` 皮肤类
  - 组件新增 `submenuTrigger: "hover"`、子菜单继承父菜单皮肤、打开后焦点抢回
  - **18 个应用里 16 个有菜单，全部走 `PopupMenu`**；菜单层迁移彻底收口
- [x] **Phase 17（2026-12-02）**：`Modal` v2 + 模态框迁移（随 v1.1.0 发布）
  - [x] 组件补齐 4 项能力：`icon`、`footer`、`cardClassName`、`onMount`（另加 `setIcon` / `setFooter`）
  - [x] 迁移 6 个应用的 `openModal`：anicraft / designcraft / materialcraft / texturecraft / effectcraft / gridcraft
  - **模态框迁移完成**：6 个应用只保留包装签名与皮肤，焦点陷阱/栈式 Esc/外点关闭统一由组件提供
  - **v1.1.0（2026-12-02）**：`1.0.1` 之后累积的 35 个批次在 CHANGELOG 收口为一个版本段落，
    包版本 `1.0.1` → `1.1.0`；尚无 git tag 与 npm 发布
- [x] **Phase 18（2026-12-02）**：P1 —— `CanvasViewport`（2D 画布视口）
  - 视图原语：中键/左键/空格拖拽平移、以光标为锚点缩放、适合窗口（尺寸变化后持续自适应）、100%、双击切换
  - `addOverlay(el, "viewport" | "content")` 双坐标系插槽、`screenToContent`/`contentToScreen`、`getState`/`setState`
  - `ImageEditor` 改为其薄封装：公开 API 与 `.lg-image-editor*` 类名不变，内部视图改由 `CanvasViewport` 承担
  - 22 个单元测试；文档页 + live demo；画廊补上 `Viewport` 与 `CanvasViewport` 两个入口
  - `apps/lightcraft` 显影画布迁移到 `CanvasViewport`（滚轮/平移/适合/双击交给组件），lightcraft 5 项 e2e 全绿
  - 同批 **`CurveEditor`**：影调曲线（单调三次插值，插点不跳变）与 cubic-bezier 缓动双模式，
    方向键微调 / 双击删点 / `allowOvershoot` 过冲；19 个单元测试；photocraft 删掉 `curves.ts`（325 行）改用它
  - 同批 **`RibbonGroup` / `RibbonButton` / `RibbonGallery`**：组标题 + 大/小/堆叠按钮 + 自定义控件 + 画廊弹层 +
    `collapsed` 溢出形态（浮层里放同一份 DOM，控件状态不丢）；11 个单元测试；两个 app 的 ribbon 迁移待做
- [x] **Phase 19（2026-12-05）**：容器化（Container）
  - `Container`（`.lg-container`）：主题作用域、13px / 18.85px 排版基线、页面级 reset 与浮层宿主；
    `activate()` 显式接管全局根，`dispose()` 恢复
  - 主题 token 改为 `lg-theme-dark/light` mixin + `:root` / `.lg-container` 双锚点，
    删除 34 条 `:root[data-lg-theme="light"] .lg-x` 祖先覆盖，暗/亮容器可嵌套
  - `Split` / `NumberField` 拖拽态写入最近容器（无容器时保留 body 回退）
  - 文档站 demo 改为容器作用域，新增 Container 页面；18 个示例应用全部迁移完成（逐应用提交 + 截图回归）
  - 新增 `./container` 子路径入口与 `findContainer()` / `activateRootScope()` 工具

---

## 1. 项目是什么

### 1.1 定位

LiteGUI 用 JavaScript/TypeScript 直接创建 DOM，不依赖 React/Vue，提供一套“桌面应用式”的界面能力：

- 可分割、可调整大小的布局（Area / Split / Panel）
- 浮动、模态、可拖拽、可缩放的窗口（Dialog）
- 菜单栏、上下文菜单、树
- 属性检查器（Inspector）和各类表单控件
- 表格、列表、控制台、曲线编辑器

它适合：Web 编辑器、节点编辑器、调试面板、内部工具、游戏/图形工具的控制台。不适合：内容型网站、需要强 SEO 的页面、需要完整设计系统的产品。

### 1.2 技术栈

| 维度 | 现状 |
| --- | --- |
| 语言 | TypeScript（`strict: true`），SCSS |
| 页面构建 | Vite 5（apps/*） |
| 库构建 | Vite 5 lib 模式（ESM + UMD / CJS）+ `tsc` 声明 |
| 运行时依赖 | `mitt`、`lodash-es` |
| 演示 | `apps/vscode`（VS Code 风格）、`apps/blender`（Blender 风格工作台）、`apps/photocraft`（图像编辑器）、`apps/vectorcraft`（矢量设计）、`apps/lightcraft`（照片显影）、`apps/filmcraft`（视频剪辑）、`apps/cadcraft`（CAD 制图工作台）、`apps/texturecraft`（3D 纹理绘制）、`apps/designcraft`（页面排版与出版） |
| 部署 | `pnpm pages:build` + `shells/gh-pages.sh`（CI 自动发布） |
| 包管理 | pnpm workspace（`pnpm-lock.yaml` 入库） |

### 1.3 目录结构

```text
packages/
  core/                    # DOM/事件/状态/Widget/utils（无 CSS）
  components/              # 全部组件（含 Inspector、Tree）、LiteGUI 命名空间、entries、styles
  elements/                # Web Components 适配层（Shadow DOM 薄封装）
  vue/                     # Vue 3 绑定
  tests/                   # Vitest + Playwright + bench
apps/                      # 18 个示例应用
  anicraft/                # 2D 矢量动画
  blender/                 # Blender 风格 3D 工作台
  cadcraft/                # CAD 2D 制图
  deckcraft/               # 幻灯片演示编辑
  designcraft/             # 页面排版与出版
  effectcraft/             # 动态图形与视觉合成
  figcraft/                # 界面设计与原型
  filmcraft/               # 非线性视频剪辑
  gridcraft/               # 电子表格
  lightcraft/              # 照片图库与非破坏性显影
  materialcraft/           # 节点式程序化材质
  pdfcraft/                # PDF 工作台
  photocraft/              # Affinity Photo 风格图像编辑
  soundcraft/              # 数字音频工作站
  texturecraft/            # 3D 纹理绘制
  vectorcraft/             # Illustrator 风格矢量设计
  vscode/                  # VS Code 风格代码编辑器
  wordcraft/               # 文字处理
docs/                      # VitePress 文档站（API 由 Typedoc 生成）
scripts/                   # size / verify-umd / verify-pack / pages:build
shells/                    # build.sh、gh-pages.sh
```

### 1.4 组件地图

| 领域 | 组件 |
| --- | --- |
| 布局 | `Area`、`Panel`、`Split`（可拖拽）、`Tabs` |
| 窗口/导航 | `Dialog`（窗口式）、`Modal`（模态）、`Menu`、`ContextMenu`、`PopupMenu`、`Popover`、`Tree` |
| 数据展示 | `Table`、`List`、`ComplexList`、`StatusBar`（items）、`Toolbar` |
| 表单/输入 | `Inspector`、`Button`、`Checkbox`、`Dragger`、`Slider`、`SliderRow`、`NumberField`、`LineEditor`、`SearchBox` |
| 反馈 | `Console`、`Toast`、`Icons` |
| 基础设施 | `LiteGUI`、`EventMitter`、`HistoryStore`、`Widget`、`Box`、`utils` |

`LiteGUI` 通过静态属性暴露 20 个组件（`LiteGUI.Area`、`LiteGUI.Dialog`、`LiteGUI.Inspector` 等），这是对上游 litegui.js 使用方式的兼容层。

---

## 2. 历史基线状态（基于 develop@6953f3d，2026-11-27）

> 本节是 v1.0 之前的问题盘点，保留作为“为什么这么排期”的依据。
> 现在的主干是 `master@a7c800f`（2026-12-02），`develop` 已并入 `master` 并删除；
> 下表的组件成熟度、类型错误数、构建结论均已不再成立。

### 2.1 分支与提交

> 现状（2026-12-02）：本地只剩 `master`，远端保留 `master` / `gh-pages`；`feat/*` 分支在 PR 合并后即删除。下表为历史记录。

| 分支/提交 | 状态 |
| --- | --- |
| `master@03c62e2` | 默认分支；旧 develop 的合并结果；缺 `Inspector`/`Tree`/`Widgets` 文件，`tsc` 36 个错误，不可构建 |
| `develop@6953f3d` | 本地分支；由 `ea2626c` amend 而来，**代码树与 ea2626c 完全一致**，只改了提交信息 |
| `origin/develop@6953f3d` | 远程分支；已指向 amend 后的提交，与本地一致；远端历史已被改写 |

当前 `develop` 与 `origin/develop` 都指向 `6953f3d`。该提交由 `ea2626c` amend 而来，代码树不变，只改了提交信息；由于属于历史改写，其他协作者需要重新同步 `develop`。**建议在基线转绿前冻结历史改写**，避免分叉扩大。

### 2.2 构建与发布：命令实测

| 命令 | 结果 | 说明 |
| --- | --- | --- |
| `npm install` | ❌ | `rollup-plugin-uglify@6` 的 peer 要求 `rollup < 2`，与 `rollup@2` 冲突；需 `--legacy-peer-deps` 才能装 |
| `npm run build:lib` | ✅ | Rollup 产出 `lib/litegui.esm.js`（约 300 KB，gzip 约 61 KB）、`lib/litegui.umd.cjs`、`lib/litegui.css`；`tsc` 另产 `lib/types` |
| `npx tsc --noEmit` | ❌ | **1192 个错误**（见 2.3） |
| `npm run build` | ❌ | 在 `tsc` 阶段失败，走不到 Vite 构建 |
| `npx vite build` | ⚠️ | 先执行 `npm run lib` 后可以成功；产物约 131 KB JS + 28 KB CSS；**新克隆直接构建会因缺少 `lib/index.css` 失败**（`editor/index.js` 直接 import 构建产物） |
| `npm pack` / 发布 | ❌ | `exports` 指向 `dist/bundle.esm.js`、`dist/bundle.umd.cjs`，实际没有任何构建命令产出这两个路径；`main` 也指向不存在的 `lib/bundle.umd.cjs` |

结论：**开发、库构建、页面构建、npm 发布是四套互不一致的路径**，需要收敛成一套。

### 2.3 类型错误分布

```text
893  src/packages/Inspector.ts
264  src/packages/Tree.ts
 23  src/packages/ContextMenu.ts
  6  src/packages/Tabs.ts
  2  src/packages/index.ts
  2  src/packages/Menu.ts
  1  src/packages/Dialog.ts
  1  src/packages/ComplexList.ts
---
1192 total
```

主要原因不是“逻辑全错”，而是迁移方式：

- `Inspector` 和 `Tree` 保留了 `Class.prototype.method = function () {}` 的旧写法，TypeScript 看不到这些成员，于是构造函数里调用 `this.addContainer()`、`this.getChildren()` 全部报“属性不存在”。
- `Inspector` 使用了 `LiteGUI.sizeToCSS`、`purgeElement`，但没有导入；`ContextMenu` 使用了 `LiteGUI.ContextMenu`、`LiteGUI.trigger`，也没有导入。这些是**运行时会直接 ReferenceError** 的问题，不只是类型问题。
- 旧 `.d.ts`（`types/core.d.ts`、`types/widgets.d.ts`）与真实实现脱节，`Menu`/`Panel` 等类型互相引用但未导入。
- 大量 `any`、隐式 `any`、未使用变量，在 `noImplicitAny`/`noUnusedLocals` 下被放大。

### 2.4 组件成熟度（需要区分“编译错误”和“运行回归”）

图例：✅ 基本可用；⚠️ 代码在但有已知缺口，未验收；❌ 已确认阻塞。

| 组件 | 状态 | 说明 |
| --- | --- | --- |
| `Area` | ⚠️ | 布局/分割逻辑基本在；`initEvent()` 用 `LiteGUI.bind(LiteGUI, "resized", ...)`，而当前 `bind` 只处理 DOM 元素，**自动 resize 实际不生效** |
| `Panel` | ⚠️ | 已修复 `this.options` 未赋值；基础布局可用；`close` 选项和 `closed` 事件没有实现 |
| `Split` | ✅ | 固定比例分栏，逻辑简单，待 smoke test |
| `Tabs` | ⚠️ | 主体已迁移；6 个类型错误；`skip_event`、拖拽/关闭等路径未验收 |
| `Dialog` | ❌ | `show()` 是空函数，非模态对话框不会挂载；`createElementButtons()` 从未调用，`this.buttons` 被赋成了第二个 header；`INSTANCE_LIST` 未初始化，`close()` 会抛错；footer 按钮依赖 `Button` 的 `click` 事件，而该事件从未 emit |
| `Menu` | ⚠️ | 类本身可创建菜单；`LiteGUI.createMenu()` 被清空；`updateMainMenu` 的闭包使用循环变量，存在点击错项风险 |
| `ContextMenu` | ❌ | 缺少 `import LiteGUI`，子菜单/关闭路径会 ReferenceError；23 个类型错误 |
| `Tree` | ⚠️ | 1.2k 行，32 个 `prototype` 方法；264 个类型错误；`getChildren`/`getParent` 运行时存在但类型不可见；未验收 |
| `Inspector` | ⚠️ | 3k 行，60 个 `prototype` 方法；893 个类型错误；缺少 `LiteGUI`/`purgeElement` 导入；未验收 |
| `Button` | ⚠️ | 渲染和 `callback` 可用；虽然继承了 `Widget`/`EventMitter`，但 `click()` 只调用 callback、不 emit 事件，导致 Dialog footer 的 `button.on("click")` 永远不触发 |
| `Checkbox` | ❌ | 构造器没有调用 `initDom()`/`initEvent()`，root 为空、无点击行为 |
| `Dragger` | ❌ | 同样没有调用 `initDom()`/`initEvent()`，root 为空 |
| `Slider` | ⚠️ | 可用；`mouseup` 用新的 bind 函数移除监听，监听器泄漏，拖拽可能在松手后继续 |
| `LineEditor` | ⚠️ | 主体可用；`width: "100%"` 赋给 canvas 会被转成 0，需区分 CSS 尺寸和画布像素尺寸 |
| `SearchBox` | ✅ | 逻辑完整，待 smoke test |
| `List` | ⚠️ | 基础列表可用；`setSelectedItem()` 是空实现；字符串项的 `checked` 状态没有真正回写 |
| `ComplexList` | ⚠️ | 可用；`selected` 字段未使用；`innerHTML` 拼接内容，需注意 XSS |
| `Table` | ❌ | 列可以传字符串，但 `cName: String(c)` 是标签语句不是赋值，字符串列名/字段都变成空；构造器要求 `options` 必传；`<table>` 直接设 `overflow` 不能滚动 |
| `Console` | ✅ | 逻辑完整；使用废弃的 `keyCode`，待现代化 |
| `EventMitter` | ❌ | 模块级 `const emitter = mitt()`，**所有实例共享同一个事件总线**；任一实例 emit 会广播给全部实例 |
| `Widget` | ⚠️ | 只是样式/尺寸链式辅助基类；没有生命周期、挂载/销毁、事件封装 |
| `LiteGUI` | ❌ | `createMenu()` 为空；`bind()` 对非 DOM 对象静默失效；`unbind` 是实例方法；`showMessage`/`popup` 依赖坏掉的 Dialog；`init()` 里有 `console.log(options)` 调试语句 |

### 2.5 工程质量与合规

| 项目 | 现状 | 影响 |
| --- | --- | --- |
| 代码量 | `src/packages` 约 10,184 行 TS；样式约 2,278 行 SCSS | 规模中等，但大文件集中 |
| 类型 | 215 处 `any`；1192 个类型错误 | `strict` 形同虚设，重构无法靠编译器兜底 |
| 循环依赖 | 11 个组件直接 `import LiteGUI from "."`（入口），入口又导入这些组件 | 初始化顺序脆弱，tree-shaking 差，测试难隔离 |
| DOM 注入 | 81 处 `innerHTML` | 用户数据/插件内容存在 XSS 风险 |
| 样式 | 全局选择器、硬编码深色配色、无 CSS 变量；`list.scss` 未被入口引入 | 与宿主页面冲突，无法做主题 |
| 可访问性 | div/span 模拟控件，缺少 ARIA、键盘导航、焦点管理 | 键盘用户和屏幕阅读器不可用 |
| 测试 | 无测试脚本、无测试文件 | 每次重构都靠手点，回归无法发现 |
| CI | 无 `.github/workflows` | 构建/类型/测试没有门禁 |
| Lint | 只有 Prettier；无 ESLint | 风格之外的错误无法拦截 |
| 许可证 | 无 `LICENSE`；上游是 MIT | **法律上不能安心发布**，必须保留上游版权声明 |
| 锁文件 | `package-lock.json`/`pnpm-lock.yaml`/`yarn.lock` 被忽略 | 依赖不可复现，今天能装明天未必 |
| 版本/发布 | `version: 0.0.0`；无 CHANGELOG、无 tag、无 release 流程 | 无法对外承诺兼容性 |
| 文档 | 只有 README；README 的组件清单已过期（说 Inspector/Tree 未完成，实际已有代码）；无 API 文档 | 新用户无法上手，维护者也会误判 |

### 2.6 主要风险排序

1. **产品不可用**：Dialog、Checkbox、Dragger、Table 等基础组件有确认回归，demo/editor 无法完整跑通。
2. **无法交付**：`tsc` 1192 错误 + 发布入口指向不存在的文件，npm 包不可用。
3. **事件系统错误**：全局 `mitt` 会让不同实例互相污染，属于隐蔽但系统性的 bug。
4. **范围过宽**：19 个组件 + 3k 行 Inspector，单人或小团队同时维护会持续失血。
5. **无回归防线**：没有测试/CI，重构（尤其是这次）很容易再次把可用代码改坏。
6. **合规缺口**：没有 LICENSE，不能合法发布衍生作品。
7. **样式/可访问性债**：全局 CSS、深色写死、无键盘支持，会阻碍真实项目采用。
8. **文档债**：README 与实际状态不一致，新人（包括未来的自己）无法判断哪些能用。

---

## 3. 产品判断与策略

### 3.1 核心价值

不是“组件数量”，而是：

- **零框架依赖**：适合嵌入任何技术栈的编辑器/工具。
- **桌面式布局与窗口**：Area/Panel/Dialog/Menu 的组合是差异化能力。
- **直接 DOM、可控**：没有虚拟 DOM 黑盒，适合与 Canvas/WebGL 编辑器集成。

### 3.2 当前最大的问题

不是缺组件，而是**缺一条可验证的基线**：

- 没有“全绿”的构建；
- 没有“哪些组件可用”的清单；
- 没有“改坏了会报警”的测试；
- 没有“装得上、用得了”的发布包。

### 3.3 策略

1. **先救活**：1 周内让 `npm ci && npm run build && npm test` 全绿，核心 demo 能跑。
2. **再收窄**：v0.1 只承诺核心 12 个组件；大组件标记 experimental。
3. **做深核心**：统一生命周期、事件、主题、可访问性，而不是继续铺新组件。
4. **最后发布**：打包、文档、CI、License、SemVer 全就绪后再谈 1.0。

### 3.4 v0.1 范围建议

**核心（必须可用）**

`LiteGUI` 核心、`EventMitter`、`Widget`、`Area`、`Panel`、`Split`、`Tabs`、`Dialog`、`Menu`、`Button`、`Checkbox`、`Slider`、`SearchBox`、`List`、`Table`、`Console`。

**Experimental（可用但不在 0.1 稳定性承诺内）**

`Inspector`、`Tree`、`ContextMenu`、`Dragger`、`LineEditor`、`ComplexList`。

**暂缓**

新增组件、框架 wrapper、可视化编辑器应用。

### 3.5 API 原则（用于后续统一）

- 构造参数统一为 `options` 对象；旧签名保留一个 minor 版本并输出 deprecation warning。
- 统一生命周期：`mount(parent)`、`destroy()`、`show()/hide()`。
- 统一值接口：`getValue()/setValue(v)`。
- 统一事件：实例级 `on/off/once/emit`，并与 DOM `CustomEvent` 桥接；不再使用全局总线。
- 组件不得从入口 `"."` 导入 `LiteGUI`；核心能力下沉到 `src/core/`。
- 样式统一 `lg-` 前缀 + CSS 变量；组件不修改 `body` 全局样式。

---

## 4. 路线图（12 周）

> 假设：1 名主要维护者、现代浏览器（Chrome/Edge/Firefox/Safari 最近两个大版本）、MIT 协议、npm 包名 `litegui`（当前 registry 未被占用）。可按实际人力压缩或拉长。

### Phase 0（第 1 周）：绿色基线

**目标**：新克隆能装、能构建、能测试；核心 demo 不再有确认的运行时错误。

| ID | 任务 | 产出/验收 |
| --- | --- | --- |
| P0-1 | 分支与依赖治理：冻结 `master`，以 `develop` 为集成分支；移除 `rollup-plugin-uglify`，升级 Vite/Rollup/TS 插件到互相兼容的版本；提交锁文件 | `npm ci` 一次成功；`git status` 干净 |
| P0-2 | 构建收敛：只保留一套库构建，产出 `dist/litegui.esm.js`、`dist/litegui.umd.cjs`、`dist/litegui.css`、`dist/types/*.d.ts`；修正 `main`/`module`/`exports`/`files`/`sideEffects` | `npm pack` 后在临时项目里 `import` 成功；CSS 可单独引入 |
| P0-3 | 类型门禁：对 `Inspector`/`Tree`/`ContextMenu` 先用 `// @ts-nocheck` 止血（登记 issue），修复其余 35 个错误 | `tsc --noEmit` 0 错误；ts-nocheck 文件不超过 3 个且有移除计划 |
| P0-4 | 事件核心：`EventMitter` 改为每个实例独立；补 `off/once`；删除全局 `mitt` 或改为显式注入 | 两个实例互不串事件；单元测试通过 |
| P0-5 | 运行时回归：修 `Dialog`（show/挂载、buttons、INSTANCE_LIST、close、modal）、`Button`（emit click）、`Checkbox`/`Dragger`（initDom/initEvent）、`Table`（字符串列、options 默认值）、`LiteGUI.bind/createMenu` | 5 个核心组件的 smoke test 通过；demo/editor 无控制台异常 |
| P0-6 | 测试与 CI：Vitest + jsdom；至少覆盖 EventMitter、Button、Dialog、Table、Tabs；GitHub Actions 执行 install/typecheck/test/build/pack | PR 上四项检查全绿 |
| P0-7 | 合规与文档：添加 MIT LICENSE（保留 Javi Agenjo 版权声明）；README 加“开发中/可用组件”状态表 | LICENSE 出现在 npm 包中；README 不再误导 |

**Phase 0 退出标准**

- 新克隆执行 `npm ci && npm run build && npm test` 全绿。
- `npm pack` 产物可安装、可 import、可用样式。
- `demo/` 与 `editor/` 能加载，核心路径无报错。
- 已知问题列表（GitHub Issues）建立，P0 问题清零。

### Phase 1（第 2–4 周）：核心可用，发布 v0.1.0

**目标**：核心 12 个组件达到“可演示、可测试、可文档化”的状态。

| ID | 任务 | 产出/验收 |
| --- | --- | --- |
| P1-1 | 拆出 `src/core/`：`dom.ts`、`events.ts`、`component.ts`、`registry.ts`；组件不再 import 入口 | 循环依赖为 0；单组件可独立测试 |
| P1-2 | 统一组件基类/生命周期：`root`、`mount`、`destroy`、`on/off/emit`、`setEnabled` | 核心组件全部迁移，旧 API 有兼容层 |
| P1-3 | Dialog/窗口管理器重写：z-index 栈、模态遮罩、焦点陷阱、ESC、拖拽/缩放、最小化/最大化 | 交互测试覆盖；键盘可关闭；无焦点逃逸 |
| P1-4 | 组件验收矩阵：Area/Panel/Split/Tabs/Dialog/Menu/Button/Checkbox/Slider/SearchBox/List/Table/Console 逐个过 | 每个组件有 demo + 单元测试 + 已知限制 |
| P1-5 | 大组件决策：`Inspector`/`Tree`/`ContextMenu` 标记 experimental 并从核心入口的稳定性承诺中排除；或投入 1 周完成类型与 smoke test | 在 README/文档中明确标注 |
| P1-6 | 文档最小集：Getting Started、安装/引入、5 个示例（布局、窗口、表单、表格、菜单）、从 litegui.js 迁移说明 | 新用户 10 分钟内能跑起一个页面 |
| P1-7 | 发布 0.1.0：CHANGELOG、git tag、npm publish（或先 dry-run） | `npm view litegui` 可见；示例项目安装成功 |

**Phase 1 退出标准**

- 核心组件 P0/P1 bug 为 0；测试覆盖率核心模块 ≥ 60%（核心基础模块 ≥ 80%）。
- 核心组件（不含 Inspector/Tree）ESM gzip ≤ 35 KB；CSS ≤ 10 KB。
- v0.1.0 tag + release notes；README 状态表与真实情况一致。

### Phase 2（第 5–8 周）：工程化与体验，发布 v0.2.0

**目标**：从“能用”到“好集成、好定制、好维护”。

| ID | 任务 | 产出/验收 |
| --- | --- | --- |
| P2-1 | 主题系统：CSS 变量/design tokens、亮/暗主题、`lg-` 前缀、组件样式隔离，移除对 `body` 的全局改写 | 同一页面可并存两套主题；宿主 CSS 不冲突 |
| P2-2 | 可访问性：ARIA role、键盘导航、焦点可见、对比度；axe-core 集成 | axe 0 critical/serious；Tab/Enter/Esc 全链路可用 |
| P2-3 | 按组件导出：`litegui/button`、`litegui/dialog` 等子路径；完善 `sideEffects`；tree-shaking 验证 | 只引入 Button 时，包体显著小于全量 |
| P2-4 | 文档站：VitePress（依赖已在 devDependencies）+ 在线 playground + API 自动生成；部署 GitHub Pages | 文档站可访问；每个导出 API 有说明和示例 |
| P2-5 | 视觉与浏览器回归：Playwright 截图对比；Chrome/Edge/Firefox/Safari 冒烟 | 主题/布局改动有截图 diff |
| P2-6 | 真实示例：工具台布局、Inspector 表单、数据表格三个完整示例 | 示例代码可复制运行 |
| P2-7 | 发布 0.2.0：迁移指南、弃用清单、性能基线 | 0.1 → 0.2 升级有明确步骤 |

**Phase 2 退出标准**

- 文档站上线；100% 导出 API 有文档。
- a11y 无 critical/serious；核心浏览器矩阵通过。
- 核心包体达标；按组件引入可用。

### Phase 3（第 9–12 周）：稳定与 1.0

**目标**：API 冻结、性能/安全达标、可长期维护。

| ID | 任务 | 产出/验收 |
| --- | --- | --- |
| P3-1 | API freeze：RC 版本、SemVer 策略、弃用周期；1.0 后 breaking change 走 major | API review 记录；无未决命名冲突 |
| P3-2 | 性能：1k 行 Table、1k 节点 Tree 的渲染/更新基准；内存泄漏检查（mount/destroy 循环） | 基准数据入库；无持续增长 |
| P3-3 | 安全：用户内容默认转义；`innerHTML` 白名单/显式 opt-in；依赖审计 | `npm audit` 无 high/critical；XSS 测试用例通过 |
| P3-4 | 发布自动化：Changesets/Release Please、npm provenance、GitHub Release、CDN 产物 | 打 tag 即自动发布 |
| P3-5 | 1.0.0：完整文档、迁移指南、示例库、支持矩阵、贡献指南 | `npm install litegui@1` 可用；release notes 完整 |

**Phase 3 退出标准**

- 0 个 P0/P1 已知问题；核心测试覆盖率 ≥ 70%。
- 浏览器矩阵、性能基准、a11y、安全审计全部通过。
- 1.0.0 发布，文档与代码一致。

### 4.1 1.0 之后（Backlog，不排期）

- 通用 UI 原语的后续批次（P1/P2）：见 [§10 App 反哺与通用 UI 原语](#10-app-反哺与通用-ui-原语p0p2)。
- Select/Combobox、DatePicker、ColorPicker、DockLayout、VirtualTable/VirtualTree 顺延到 P1/P2。
- `editor/` 从手工示例升级为真正的可视化编辑器 showcase。
- 框架 wrapper（React/Vue）——只在有明确需求时做。
- i18n/RTL、SSR 安全、Web Components 封装。
- 设计 token 包/图标包（P1 的 `Icon` 注册表是第一步）。

---

## 5. 验收指标

| 维度 | 指标 | 目标 |
| --- | --- | --- |
| 构建 | 新克隆 `npm ci && npm run build` | 0 错误，≤ 3 分钟 |
| 类型 | `tsc --noEmit` | 0 错误（ts-nocheck 文件有清单和移除期限） |
| 测试 | 核心模块行覆盖率 | ≥ 60%（基础模块 ≥ 80%） |
| 体积 | 核心组件（不含 Inspector/Tree）ESM gzip | ≤ 35 KB |
| 样式 | 核心 CSS gzip | ≤ 10 KB |
| 运行时 | P0/P1 已知问题 | 0 |
| 可访问性 | axe critical/serious | 0 |
| 文档 | 导出 API 覆盖率 | 100% |
| 发布 | `npm pack` + 临时项目安装 | 每次 PR 验证 |
| 兼容 | 浏览器 | Chrome/Edge/Firefox/Safari 最近两个大版本 |

---

## 6. 未来 7 天任务清单

- [x] 确认分支策略：`master` 冻结，`develop` 作为集成分支；为当前工作开 PR。
- [x] 修复 `npm install`：移除 `rollup-plugin-uglify`，升级构建链，提交锁文件。
- [x] 统一库构建与 `package.json` 出口；`npm pack` 冒烟。
- [x] 对 `Inspector`/`Tree`/`ContextMenu` 加临时 `@ts-nocheck`，修完其余类型错误，`tsc` 归零。
- [x] 重写 `EventMitter` 为实例级事件总线，补测试。
- [x] 修 `Dialog` 的 show/挂载、按钮、`INSTANCE_LIST`、close/modal。
- [x] 修 `Button` 的 click 事件、`Checkbox`/`Dragger` 的初始化、`Table` 的字符串列。
- [x] 修 `LiteGUI.bind`、`createMenu`、`showMessage/popup` 的依赖链。
- [x] 加 MIT LICENSE（保留上游版权）与 README 状态表。
- [x] 建 Vitest + jsdom + GitHub Actions 最小流水线。

---

## 7. 需要确认的决策

1. **提交历史**：已确认；`origin/develop` 指向 amend 后的 `6953f3d`，后续基线转绿前冻结历史改写。
2. **默认分支**：已确认；`master` 为唯一主干。`develop` 分支已于 2026-12-02 并入 `master` 后删除，
   后续按 `feat/*` 开分支 → PR → 合并后删除 流转。
3. **包名/发布**：已确认使用 `litegui`（registry 当前未占用）；是否发布公共 npm 在 0.1.0 前决定。
4. **兼容性**：是否必须兼容上游 litegui.js 的旧签名/全局 `LiteGUI` 用法？兼容一个 minor 还是长期保留？
5. **大组件归属**：`Inspector`/`Tree`/`ContextMenu` 是 v0.1 必须可用，还是允许 experimental 到 0.2？（已决：组件统一留在 `@gausszhou/litegui-components`，只标记 experimental）
6. **浏览器基线**：只支持现代浏览器（推荐），还是需要兼容旧版/IE？
7. **投入节奏**：12 周是目标还是上限？是否有其他人可以分担测试/文档？

---

## 8. 风险与应对

| 风险 | 触发信号 | 应对 |
| --- | --- | --- |
| 历史改写导致协作冲突 | 协作者未重新同步、远程/本地再次分叉 | 已改写的历史通知协作者重新拉取；基线转绿前冻结再次改写 |
| 范围蔓延 | 又在加新组件 | v0.1 范围冻结；新组件进 backlog |
| 旧代码迁移成本失控 | Inspector/Tree 类型错误长期不降 | 先 ts-nocheck 止血；按“声明合并”或“重写为 class 方法”两条路评估，设 1 周上限 |
| 全局样式破坏宿主 | 用户反馈样式冲突 | `lg-` 前缀 + CSS 变量 + 作用域；1.0 前完成 |
| 包体反弹 | gzip 超预算 | 按组件入口 + 构建体积门禁 |
| 无测试导致再次回归 | 修 A 坏 B | 每个 P0 修复必须带测试；CI 拦截 |
| 单人维护中断 | issue/PR 积压 | 文档化架构决策；CI 自动化；控制范围 |
| 许可证问题 | npm 发布被质疑 | Phase 0 补 MIT + 上游版权声明 |

---

## 9. 一句话路线图

> **先救活基线 → 把核心 12 个组件做扎实并发布 1.x → 用 18 个 demo 应用反哺通用 UI 原语：P0 已落地轻量浮层/表单/历史栈（行为进库、皮肤进 app），P1 补属性面板与颜色/布局容器，P2 做多轨时间轴与节点图。**

---

## 10. App 反哺与通用 UI 原语（P0/P1/P2）

> 依据：2026-11-29 对 18 个示例应用的 UI 复用盘点。结论是“组件不少，但可用原语不够轻”：
> 应用作者宁可复制 12 份 `ui.ts`，也不愿接入旧式 `Inspector`/`Menu`/`Dialog`/`Split`。

### 10.1 盘点结论

| 指标 | 数值 |
| --- | --- |
| 示例应用 | 18 个，TS 124,091 行 + CSS 43,416 行 |
| 组件采用 | `HeaderBar` 14/18、`StatusBar` 7/18、`Toolbar` 4/18，其余 ≤2，`Inspector`/`Table`/`Menu`/`Split`/`List` 为 0 |
| 重复实现 | 15 份弹出菜单、11 份模态框、11 份 toast、17 份图标集（1,977 行）、12 份 UI 工具层 |
| 主题接入 | 仅 vscode（111 处）与 blender（67 处）使用 `var(--lg-*)`，其余 16 个应用为 0 |
| 硬伤示例 | `Split` 无拖拽、`StatusBar` 只有 left/right 文本、`Timeline` 单轨、`Dialog` 是桌面窗口、`Inspector` 3,051 行 prototype API + `@ts-nocheck` + jscolor 依赖 |

### 10.2 设计原则

1. **行为进库，皮肤进 app**：新组件只提供行为、布局、ARIA 与 BEM 插槽；视觉由 `--lg-*` token + app 覆写类完成。
2. **一律向后兼容**：`StatusBar`/`Split` 通过新增 API 扩展，旧签名与默认行为不变。
3. **不做第三套同类组件**：`Modal` 与 `Dialog`（窗口式）并存但定位不同；`PopupMenu` 复用 `ContextMenu` 的条目语义，后续由 `ContextMenu` 内部改用 `Popover`。
4. **领域逻辑不进库**：画布命中、色彩管理、WebAudio、材质求值、文档模型、缩略图渲染等留在 app。

### 10.3 P0（已完成）

| 组件 | 入口 | 解决的问题 | 状态 |
| --- | --- | --- | --- |
| `Toast` | `@gausszhou/litegui-components/toast` | 11 份各自实现的 toast；tone/时长/队列/去重 | ✅ |
| `Popover` | `.../popover` | 12 份锚定浮层定位、外点关闭、Esc、碰撞翻转 | ✅ |
| `PopupMenu` | `.../popup-menu` | 15 份弹出菜单；checked/shortcut/danger/disabled/分隔/子菜单/键盘导航 | ✅ |
| `Modal` | `.../modal` | 11 份模态框；遮罩、焦点陷阱、栈式 Esc、`confirm`/`prompt` | ✅ |
| `NumberField` | `.../number-field` | 数值拖拽（scrub）、方向键、精度、单位、live/commit 两段式 | ✅ |
| `SliderRow` | `.../slider-row` | 标签 + 滑块 + 数值 + 默认值复位的组合行 | ✅ |
| `Icon` | `.../icons` | 17 份图标集；命名注册表 + 应用覆盖 | ✅ |
| `HistoryStore` | `@gausszhou/litegui-core` | 至少 10 个应用手写快照栈；泛型 undo/redo/合并/跳转 | ✅ |
| `StatusBar` items API | `.../status-bar` | 仅 left/right 文本；新增 item 增删改、点击、排序、overflow | ✅ |
| `Split` 可拖拽 | `.../split` | 无拖拽分栏；新增 splitbar、min/max、`onResize` | ✅ |

### 10.4 P1（下一批，需要先统一 token）

- [x] `PropertyPanel`（schema 驱动 + `Section`/`NumberField`/`ColorField`，替代旧 `Inspector` 路径）——2026-11-30 完成首版，`ColorField` 暂用原生取色 + hex
- [x] `ColorPicker` / `SwatchGrid`（14 个应用有色板需求；设计类 app 的 CMYK/专色模型留在 app）——2026-11-30 完成
- [x] `Toolbar` v2（分组、溢出、下拉）——2026-11-30 完成
- [x] `RibbonGroup` / `RibbonButton` / `RibbonGallery`（deckcraft 770 行 + wordcraft 523 行的拼字符串辅助函数）——2026-12-02 完成组件、
  画廊与折叠溢出；2026-12-04 wordcraft 全量迁移（10 个标签页，样式与 e2e 契约不变）；
  2026-12-04 deckcraft 迁移完成（11 个标签页 + 标签栏，画廊以 `addContent()` 挂载）
- [x] `Outliner`（图层/对象树，替代 10 个应用的手写行模板）——2026-11-30 完成
- [x] `DockPanel`（停靠面板：标签栏 + 内容区 + 拖拽尺寸 + 折叠）——2026-12-04 完成组件，
  designcraft 右侧面板与 soundcraft 底部停靠（MIDI 编辑器，含拖拽改高与收起）均已迁移
- [x] `CanvasViewport`（供 lightcraft/photocraft，`ImageEditor` 改为其薄封装）——2026-12-02 完成组件、`ImageEditor` 与 lightcraft 显影画布迁移；
  photocraft 的 `workspace.ts` 是单 canvas 逐帧重绘（缩放时重画以保证锐利），换成 DOM 变换会掉锐度，留待评估
- [x] `CurveEditor`（影调曲线 / cubic-bezier 缓动，替代 photocraft `curves.ts` 等手写曲线面板）——2026-12-02 完成
- `Split` 的可拖拽分栏已在 P0 落地，此处不再重复排期

- [x] 应用迁移到 `PropertyPanel`：deckcraft 已完成（Slide 5 个分区 / Format Shape 6 个分区 + Text 标签页，
  自定义字段承载分段、色板、渐变编辑与按钮组）——2026-12-05
- [x] photocraft 已完成（Adjustments 3 个分区 / Properties 4 个分区，曲线编辑器、通道芯片、色板条、
  模式按钮与状态徽标用 `custom` 字段承载）——2026-12-05
- [x] figcraft 已完成（设计 17 种分区 + 原型 3 个分区 + 开发 5 个分区，油漆行、效果卡、交互卡、
  代码块、布局网格用 `custom` 字段承载）——2026-12-06
- [ ] `Inspector` 删除排期已定（2026-12-06）：自 1.2 废弃、2.0 移除，
  盘点与清单见 [Inspector 删除计划](/design/inspector-removal)；elements / vue 的 `PropertyPanel` 包装已补
  （`<lg-property-panel>` / `LiteGuiPropertyPanel`），2.0 可连同旧组件一起删除
- [ ] `NodeEditor` 删除排期已定（2026-12-06）：自 1.2 废弃、2.0 移除，
  盘点与清单见 [NodeEditor 删除计划](/design/node-editor-removal)；仓库内已零应用引用
  （blender 三处节点工作区已迁移 `NodeGraph`）；elements / vue 的 NodeGraph 包装已补（2026-12-07）

### 10.5 P2

- [x] `TrackTimeline`（多轨 + 区间 + 缩放，`Timeline` 成为单轨特例）——2026-12-05 完成组件；
  2026-12-06 新增 `interactive: false` 只读模式并完成 **filmcraft** 迁移（自定义拖拽工具保留在应用侧，
  时间轴渲染 / 标尺 / 播放头 / 缩放交给组件）；soundcraft 是 DAW 多行标尺 + automation lane + MIDI 编辑器，
  与 TrackTimeline 的单标尺模型不匹配，保留自定义时间轴、不迁移（需要只读预览时可复用 `interactive: false`）
- [x] `NodeGraph`（`NodeEditor` v2：pan/zoom/grid + 节点渲染器 + 右键/搜索）——2026-12-05 完成组件、
  19 条单元测试与文档页；2026-12-06 blender 三处节点工作区迁移完成（Shading / Compositing / Geometry Nodes），
  `NodeEditor` 组件保留、暂无应用使用
- [x] `MediaGrid` / `ThumbnailStrip`（素材箱与胶片条：多选、键盘导航、右键、禁用项）——2026-12-05 完成组件、
  21 条单元测试与文档页
- [x] `ScopeView`（直方图/波形/矢量示波器）——2026-12-06 完成组件（waveform / vectorscope / histogram、
  DPR 自适应、`pixelStep` 采样、RGB / 亮度直方图）、4 条单元测试、文档页与 3 个 demo；filmcraft 的 Waveform / Vectorscope 已迁移（每帧 `setSource(programCanvas)`）
- [x] `MenuBar`（条目每次打开现算）——2026-12-04 完成组件；soundcraft、cadcraft、vectorcraft、figcraft、texturecraft、blender、photocraft、materialcraft、designcraft、anicraft 共 10 个应用迁移完毕（pdfcraft 是单个汉堡菜单，不适用）
- [x] `CommandPalette`（子序列模糊匹配 + 命中高亮 + 键盘操作）——2026-12-05 完成组件与 anicraft 迁移
- [x] `Ruler`（水平 / 垂直标尺：刻度、区间、指针标记、缩放与偏移）——2026-12-06 完成组件、
  15 条单元测试与文档页；designcraft（canvas 手绘）与 vectorcraft（SVG 内嵌 → DOM 覆盖层）均已迁移
- [x] `Viewport` overlay 插槽——2026-12-06 完成 `addOverlay` / `updateOverlay` / `removeOverlay` /
  `clearOverlays` / `getOverlayItems` / `getOverlayLayer`、世界坐标投影与屏幕锚点、相机后方 / 画面外裁剪、
  4 条单元测试与文档示例；blender 快捷键提示迁移
- [x] 组件文档改为 Element Plus 组织方式（基础用法 → 分特性示例 → 完整 API，示例自带可展开源码）——2026-12-05 完成
  `<ComponentDemo>` 源码面板、[文档结构约定](/design/component-docs)，**39 个组件页全部迁移**（119 个独立 demo），
  一个组件一次提交；docs e2e 覆盖所有页面（示例数 ≥2、源码面板数与示例数一致、API 分节存在）
- [x] 把 `Tree` 从实验性组件转为常用组件——2026-12-05：去掉 `@ts-nocheck`（264 个类型错误清零）、
  修复折叠/过滤/`updateItemId`/`getAncestors`/`isAncestor` 六处真实缺陷、补 25 条单元测试、纳入覆盖率统计、
  独立文档页与 live demo；`Inspector` 仍为 experimental

### 10.6 验收标准

- 每个新组件：单元测试覆盖核心交互；类型 0 错误；独立文档页（含 live demo）。
- P0 实测：新增 10 个测试文件 / 85 个用例（全仓 286 passed），覆盖率 82.97% statements；130 个 Chrome e2e 全绿；`pnpm verify-pack` 4 个包通过。
- 向后兼容：`pnpm test`、`pnpm test:e2e`、`pnpm build` 全绿；旧 `StatusBar`/`Split` 用法不受影响。
- [x] 迁移试点（2026-11-29）：vscode 的 `.app-toast` 手写实现改为 `ToastHost`（保留 `.app-toast` 类做皮肤）；
  anicraft 的 `openMenu/closeMenu/isMenuOpen` 与 `toast()` 改为委托 `PopupMenu` / `ToastHost`，调用点零改动，
  仅用 `.ac-popup-menu` / `.ac-toast` 覆盖皮肤。两个应用 20 个 e2e 通过，并补了菜单位置/关闭移除、toast 右下角等断言。
- 试点结论：行为层替换成本低；**皮肤桥接**是主要成本——无 token 的应用需要几十行类名覆盖，
  因此 P1 应先做设计 token 接入，再推广 PropertyPanel 等大组件。
