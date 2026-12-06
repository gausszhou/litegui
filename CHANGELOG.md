# Changelog

## Unreleased

### docs e2e 稳定性：源码面板与示例同时就绪

- `ComponentDemo` 之前先挂载 demo、再单独 `import` 源码原文，源码面板会晚一拍出现；docs e2e 的
  「每个示例都带可展开源码」在 command-palette 等页面偶发计数不足；
- 改为 demo 与 `?raw` 源码并行加载（`Promise.all`），两者一起赋值；docs e2e 同时把源码数量断言换成
  `expect.poll`，实测结构用例连跑 5 次、整套 docs e2e 9/9 稳定通过。

### filmcraft 示波器迁移到 ScopeView

- color 工作区的 Waveform / Vectorscope 从应用内的 `scopes.ts`（直接读画布像素）改为两个 `ScopeView` 实例：
  `mode: "waveform"` / `"vectorscope"`，`source` 每帧指向 `#fc-program`；
- 示波器面板重建（切标签）或离开 color 工作区时销毁实例，避免 ResizeObserver 泄漏；切回时自动重建；
- 删除 `apps/filmcraft/src/scopes.ts`，e2e 增加 `.lg-scope__canvas` 可见性断言，filmcraft e2e 7/7。

### NodeGraph 的 elements / vue 包装

- 新增 `<lg-node-graph>`：JS 属性 `nodes` / `links` / `renderBody`，attribute `readonly` / `height` / `grid` / `hint`，
  方法 `fitView()` / `select(id)`，事件 `litegui-change` / `litegui-select` / `litegui-contextmenu`；
- 新增 `<LiteGuiNodeGraph>`：支持 `v-model:nodes` / `v-model:links`（拖拽、连线、删除后回写），
  暴露 `getInstance()` / `fitView()`；
- 修复 `NodeGraph` 的 `onChange` / `onSelect` 选项此前只声明、从未触发的问题（现在与 `change` / `select` 事件同时触发）；
- 补齐 web-components / vue 文档表格与示例，elements README 计数 30 → 31；NodeEditor 删除计划里的「包装缺口」标记完成。

### NodeEditor 进入废弃期（计划 2.0 移除）

- `NodeEditor`（v1）加 `@deprecated`，命名导出与 `./node-editor` 入口同步标注，指向 `NodeGraph`；
  不打印运行时警告，行为不变；
- 新增 [NodeEditor 删除计划](/design/node-editor-removal)：盘点 components / elements / vue / tests / docs
  的引用面、`--lg-node-editor-*` token 与 `NodeGraph.scss` fallback、2.0 逐项删除清单与验收；
- 记录唯一缺口：elements / vue 目前没有 `NodeGraph` 包装，建议 1.3 补 `<lg-node-graph>` / `LiteGuiNodeGraph`
  后再删旧包装；blender 的 `mountNodeEditor()` 等命名是迁移残留，实际已用 `NodeGraph`。

### ScopeView 视频示波器

- 新增 `ScopeView` 组件：`waveform`（亮度波形）、`vectorscope`（Cb/Cr 矢量）、`histogram`（RGB 叠加 / 亮度）三种模式；
- `source` 支持 `HTMLCanvasElement` / `HTMLImageElement` / `ImageData`，跟随容器尺寸与 devicePixelRatio 重绘，
  `pixelStep` 控制采样密度；颜色走 `--lg-scope-*` 变量；
- API：`setMode` / `setSource` / `setPixelStep` / `draw` / `appendTo` / `destroy`，`draw` 事件与 `onDraw` 回调；
- 补 4 条单元测试、文档页与波形 / 矢量 / 直方图 3 个 demo，注册到组件总览与 docs e2e。

### TrackTimeline 只读模式 + filmcraft 时间轴迁移

- `TrackTimeline` 新增 `interactive` 选项（默认 `true`）：传 `false` 时不绑定标尺 / 播放头 / 轨道头 /
  片段的指针事件与组件快捷键，只负责渲染；`setTime` / `select` / `setZoom` / `timeFromClientX()` 等
  程序化 API 保持不变，供应用自己接管交互；
- `renderClip` 改为在片段 body 挂载后调用，应用可以从 `host.parentElement` 拿到片段元素设置背景图 / 类名；
- filmcraft 时间轴迁移到 `TrackTimeline`：轨道头、片段缩略图 / 波形 / 关键帧、标记与 in/out 走
  `renderTrackHeader` / `renderClip` / `renderRulerExtra`；原有的 slip / slide / rate / ripple 拖拽、
  razor / title / hand / zoom 工具保留在应用侧，通过 `timeFromClientX()` 与组件几何对齐；
- filmcraft e2e 7/7 全绿（新增时间轴轨道数 / 拖拽 / 撤销用例）。

### PropertyPanel 的 elements / vue 包装

为 Inspector 在 2.0 移除铺路，两个包装层补上 `PropertyPanel`：

- elements：新增 `<lg-property-panel>`，attribute 支持 `columns` / `show-filter` / `filter-placeholder` /
  `disabled`，schema 与值通过 JS 属性 `sections` / `values` 传入；事件 `litegui-change`、
  `litegui-commit`、`litegui-section-toggle`；
- Vue：新增 `<LiteGuiPropertyPanel>`，props `sections` / `values` / `columns` / `showFilter` /
  `filterPlaceholder` / `disabled`，支持 `v-model:values`，事件 `change` / `commit` / `section-toggle`；
- 两个包装都暴露原生实例（`component` / `getInstance()`），属性变更时重建或就地更新；
- 补充 elements / vue 单测（各 1 条），文档表格与 Inspector 删除计划同步更新。

### blender 节点编辑器迁移到 NodeGraph

blender 的 Shading / Compositing / Geometry Nodes 三处节点工作区原来用 `NodeEditor`（无平移缩放、
连线重算靠 refresh），现在统一换成 `NodeGraph`：

- 三处编辑器改为 `NodeGraph`，保留 1:1 的节点位置与 12px 节点字号；新增滚轮缩放、空白拖动平移、
  `fitView()` 等能力；
- 键盘处理改为识别 `.lg-node-graph`，节点内的 Delete 交给 `NodeGraph`，不再触发场景删除；
- 新增 `NodeGraph` 的 `hint` 选项：可自定义底部提示文案，传 `null` 隐藏；blender 用英文提示
  （迁移前 `NodeEditor` 是英文，`NodeGraph` 默认中文）；
- e2e 选择器更新为 `.lg-node-graph__node/__port/__dot/__link`，9 项 blender e2e 全绿；
- `NodeEditor` 组件本身保留（无仓库内应用使用），后续可参考 `Inspector` 的废弃流程。

### Viewport 的 DOM overlay 插槽

`Viewport` 以前只有 canvas 里画的 gizmo / 编辑叠加，应用想加标签、角标或 HUD 只能自己往根节点塞绝对定位元素，
相机变化时不会跟着走。现在提供一层 DOM 叠加：

- `ViewportOverlay`：`element` + 可选 `position`（世界坐标，随相机投影）、`anchor`（`top-left` / `top-right` /
  `bottom-left` / `bottom-right` / `center`）、`offset`、`centered`、`interactive`、`visible`、`className`；
- `addOverlay()` / `updateOverlay()` / `removeOverlay()` / `clearOverlays()` / `getOverlayItems()`，以及
  `getOverlayLayer()` 直接拿 `.lg-viewport__overlays` 容器；
- 世界坐标的项在绘制后重新投影，相机后方或画面外的项自动隐藏；屏幕锚点按 `anchor` 定位，
  默认不接收指针事件，不挡画布交互；
- 文档页新增「DOM overlay 插槽」示例（HUD 角标、世界坐标标签、旋转 / 重置），补 4 条单元测试；
- blender 的快捷键提示从手动 `viewport.root.appendChild` 改为 `addOverlay({ anchor: "bottom-left" })`，
  位置与各工作区的隐藏规则保持不变。

### Inspector 进入废弃期（计划 2.0 移除）

三个应用的属性面板迁移完成后，`Inspector` 不再有仓库内依赖，正式进入废弃期：

- 命名导出、`./inspector` 子路径入口与 `LiteGUI.Inspector` 静态成员标注 `@deprecated`，不打印运行时警告；
- 新增 [Inspector 删除计划](/design/inspector-removal)：盘点 components / elements / vue 三包的依赖
  （含 `<lg-inspector>`、`LiteGuiInspector`）、1.2 废弃 → 1.3 可选包装 → 2.0 删除的排期、逐项删除清单、
  验收命令与风险对策；
- 文档同步：[实验性组件](/experimental) 加废弃横幅，`API 稳定性`、组件总览与 ROADMAP 链接到计划。

`Inspector` 本体、样式与测试在 1.2.x 保持不变；2.0 删除时按计划清单一次性清理。

### Ruler 标尺组件

新增 `Ruler`：水平 / 垂直标尺，负责刻度、区间与指针标记，画布内容仍归应用。designcraft / vectorcraft /
figcraft 里各自手写的标尺刻度、单位换算与拖拽逻辑可以收敛到这一份实现。

- 刻度按「标签间至少 `minLabelGap` 像素」自动挑 1 / 2 / 5 × 10ⁿ 的主刻度与 4 / 5 等分的次刻度，
  `zoom`（每单位像素）/ `offset`（滚动偏移）变化后重算；
- `unit`（`px` / `mm` / `cm` / `in`）只影响标签格式：`px` 取整，物理单位最多两位小数并去尾零；
- `ranges` 画 in/out、选中区段或镜头范围，支持 `color` / `className` / `label`，超出可视范围自动裁剪；
- 指针点击 / 拖动与键盘（方向键、Shift ×10、PageUp / PageDown、Home / End）都会吸附后派发 `seek`，
  标记变化派发 `markerchange`；根节点是 `role="slider"`，带 `aria-valuemin/max/now`；
- 不传 `length` 时按容器尺寸测量，并用 `ResizeObserver` 跟随布局变化；
- 文档页含 3 个示例（缩放与偏移、单位与方向、区间与吸附），15 条单元测试。
- designcraft 迁移：顶部 / 左侧标尺从 canvas 手绘改为 `Ruler`，厘米刻度、选中框高亮区间与缩放 / 平移同步；
  `Ruler.setView({ zoom, offset, ranges })` 用于一次更新、只重绘一次。
- vectorcraft 迁移：SVG 里内嵌的 `<g class="vc-rulers">` 改为 DOM 覆盖层，`.vc-stage` 拆出常驻的
  SVG 宿主与两条 `Ruler`（像素刻度、artboard 高亮区间）；`render()` 只换 SVG 内容，标尺不重建，
  缩放 / 平移跟随，`no-rulers` 开关与外观保持不变。

### FigCraft 检查器迁移到 PropertyPanel

figcraft 右侧的设计 / 原型 / 开发三个检查器原是 `panels.ts` 里 1200 多行手写 DOM，现在分区与字段交给 `PropertyPanel`：

- 设计：对齐、位置与尺寸、自动布局、外观、文本、组件实例、组件、填充、描边、效果、导出共 17 种分区
  （按选中对象组合）；无选中时的页面 / 快速开始 / 文件信息，以及多选面板同样 schema 化；
- 原型：交互、滚动行为、流程；开发：Inspect、开发状态、代码、尺寸与样式、交付；
- 数值、下拉、开关、文本、多行文本改用原生字段，对齐按钮组、自动布局方向 / 换行、内边距、
  布局网格、油漆行（渐变 / 变量绑定）、效果卡、交互卡、代码块、流程列表等继续用 `custom` 字段承载；
- 分段、开关、颜色、代码等控件保留原有 class 与交互，e2e 的 `[data-prop]` 选择器改为面板行
  `[data-key]`，其余断言不变；检查器滚动位置在重建后恢复；
- 清理旧检查器专用 CSS（`.fc-section*`、`.fc-toggle*`、`.fc-grid-3`、`.fc-inline-row`、
  `.fc-size-modes`、`.fc-page-info`），新增 `--lg-*` → `--fc-*` token 桥接。

顺带修掉 `PropertyPanel` 的一个可访问性问题：不可折叠分组的标题原来标 `aria-disabled="true"`，
导致标题里的 `actions` 按钮被辅助技术（以及 Playwright 的 enabled 检查）当成禁用。现在改为
`role="heading"` + `aria-level="3"`、退出 tab 序列，按钮保持可用；文档与单测同步更新。

### Photocraft 属性面板迁移到 PropertyPanel

photocraft 右侧的 Adjustments / Properties 面板原是 `renderInspector()` 拼 HTML 字符串 + `bindAdjustments()` 事后绑定，
现在分区与字段交给 `PropertyPanel`：

- Adjustments 3 个分区（Curves / Levels / White Balance）：曲线预设改为 select 字段，通道芯片、
  曲线编辑器（含读数与 Reset）、Levels 模式按钮用 `custom` 字段承载；
- Properties 4 个分区（Document / Colour / Document Setup / Metadata）：只读项改用 `readonly` 字段，
  色板条与绿色 Open 状态用 `custom` 字段，DPI 与 Background 改为可编辑字段；
- 保留 e2e 依赖的 `#curves-canvas[data-points]`、`#curves-readout`、`#curves-reset`，
  曲线编辑结果在切换标签页后不丢失；面板重建后恢复滚动位置与分区折叠状态；
- 清理旧面板专用 CSS（`.pc-section*`、`.pc-slider*`、`.pc-property-grid`、`.pc-field-row`、`.pc-mini-select`），
  新增 `--lg-*` → `--pc-*` token 桥接与分区卡片样式。

photocraft e2e 新增一条用例：两个标签页的 `.lg-property-panel__section` 数量与标题，以及修改 DPI 后的状态栏提示。

### DeckCraft 属性面板迁移到 PropertyPanel

deckcraft 右侧的「格式」面板原是 974 行拼 HTML 字符串 + 事后绑定事件，现在分区与字段交给 `PropertyPanel`：

- Slide 面板 5 个分区（Background / Transition / Theme / Slide size / Notes），
  其中背景三态、渐变预设、主题网格、尺寸按钮用 `custom` 字段承载；
- Format Shape 面板 6 个分区（Fill / Line / Effects / Size & position / Arrange / Animation），
  Text 标签页拆成 Text + Animation 两段；
- 分段按钮、色板、渐变编辑（色标增删与拖动）、排列/对齐按钮组、文本格式开关都保留原交互；
- 撤销快照仍是「一次手势一条」；面板重建后恢复滚动位置；
- 顺带修好属性面板标题栏的关闭按钮（原来 `data-close-inspector` 没有任何监听，点了没反应）；
- 清理了只服务于旧字符串面板的 CSS（`.dc-insp-section*`、`.dc-insp-field*`、`.dc-insp-input`、
  `.dc-insp-grid2`、`.dc-insp-range*`），并用 bridge 样式把 `--lg-*` token 映射到 deckcraft 的 `--dc-*`。

deckcraft 的 e2e 分区断言改为 `.lg-property-panel__section`，其余断言不变。


### Inspector 标记为待迁移，文档指向 PropertyPanel

- `Inspector` 类加 `@deprecated` JSDoc，指向 `PropertyPanel`；仍保留 0.2 的命令式 API、
  `LiteGUI.Inspector` 静态成员与 `./inspector` 子路径（本版本不删，不改变行为）；
- [实验性组件](/experimental) 重写：补 Inspector → PropertyPanel 的能力对照表与并排代码，
  说明 `addTree`/`addArray`/`addTags` 等用 `custom` 字段承接；
- 修正过时表述：`Tree`、`ContextMenu`、`Dragger`、`LineEditor`、`ComplexList`、`Viewport` 早已转正
  （无 `@ts-nocheck`、纳入覆盖率与单测、有独立文档页），实验性清单现在只剩 `Inspector`。


### 各应用的标题与 favicon 统一

- 18 个示例应用的 `<title>` 统一为 `LiteGUI - <name>`（如 `LiteGUI - CADCraft`、`LiteGUI - VS Code`）；
- favicon 统一为 `<link rel="icon" type="image/svg+xml" href="./favicon.svg" />` 并指向**本应用自己的图标**：
  - 原来引用根目录 `../../favicon.svg` 的 7 个应用（cadcraft、gridcraft、lightcraft、pdfcraft、photocraft、vectorcraft、wordcraft）、
    没有 icon 的 blender、以及 `href="data:,"` 的 vscode，新增了各自的 `public/favicon.svg`；
  - 其余 9 个已有独立图标的应用保持原图标，只统一了 link 写法与路径；
- 新增 38 条单元测试（`app-shell.test.ts`）：标题格式、单条 icon、`./favicon.svg` + `image/svg+xml`、
  `public/favicon.svg` 存在且是合法 SVG、18 个图标互不相同；
- 三个运行时改写标题的应用（DeckCraft、GridCraft、WordCraft）改为 `LiteGUI - <name> — <文档名>`，
  保留文档名但前缀统一。

### MediaGrid / ThumbnailStrip：媒体缩略图

新增两个媒体浏览组件（`/media-grid`、`/thumbnail-strip` 子路径）。

**MediaGrid** —— 媒体缩略图网格（素材箱 / 帧浏览）：

- 自适应列数或固定 `columns`；缩略图高度、裁切方式、`showLabels` 可配；
- 选择模式 `single` / `multi` / `none`：`Ctrl`/`⌘` 点选切换、`Shift` 区间扩选（自动跳过禁用项）；
- `listbox`/`option` 语义 + 方向键 / `Home`/`End` / `空格` / `Enter` 键盘操作；
- 双击或 `Enter` 派发 `open`，右键载荷带 `item` / `index` / 视口坐标；
- `setSelection` / `clearSelection(emit?)` 程序化更新，`columnCount()` 按实际布局推算列数。

**ThumbnailStrip** —— 横向缩略图条（胶片条 / 素材条）：

- 单项可带 `label` / `meta` / `badge`，无图时用 `color` 占位；
- 点击 / 方向键选中（跳过禁用项），双击或 `Enter` 派发 `activate`；
- `setActive()` / `scrollToItem()` 会把选中项滚到可视区域；
- 单项宽度、裁切方式可通过 CSS 变量覆盖。

两个组件共 21 条单元测试。


### NodeGraph：节点图（NodeEditor v2）

新增 `NodeGraph`（`@gausszhou/litegui-components/node-graph`），`NodeEditor` 保持原样、API 不变，新代码建议用 v2。

- **内建视图**：滚轮以指针为锚点缩放（`minZoom`–`maxZoom`）、空白处/空格/中键拖动平移、点阵或线框网格随缩放走；
  `fitView()` / `fitToNodes(ids?)` / `centerOn(id)` / `zoomTo()` 直接操作视图；
- **数据与视图分离**：节点坐标是世界坐标，导出纯函数 `screenToWorld` / `worldToScreen` / `zoomAtPoint`；
- **自定义渲染**：`renderBody(node, body)` 在端口列前追加任意 DOM，`data` 字段透传；
- **右键与搜索**：`contextmenu` 事件带节点 + 视口坐标 + 世界坐标（不绑定菜单实现）；
  `search(query)` 按标题/端口名匹配，`highlight(ids, focus)` 高亮并进入过滤态；
- **交互**：拖动节点、拖端口连线（非法/重复连线被拒并派发 `connect { accepted: false }`）、
  `Delete` 删除节点连带清理连线、`Esc` 取消进行中的操作、方向键微调（`Shift` ×10）；
- 新增 19 条单元测试（坐标换算、缩放锚点、连线校验、删除级联、`renderBody`、右键载荷、只读模式、destroy）。


### 文档：组件页改为「基础用法 → 分特性示例 → 完整 API」

参考 Element Plus 的组织方式重写**全部 39 个组件页**（2026-12-05 完成）：

- `<ComponentDemo>` 自带**可展开的源码面板**（「查看代码」），文档里不再手写 `<<< @/demos/...`；
  面板用 VitePress 主题变量，跟随明暗色切换；
- 新增[组件文档结构](/design/component-docs)：页面骨架、命名约定、demo 写法与可用辅助类；
- 39 个组件页、119 个独立 demo（每个特性一个文件），例如 **Button**（基础 / 尺寸 / 事件）、
  **Checkbox**（基础 / 尺寸 / 受控更新）、**Dialog**（基础 / 页脚按钮 / 实例方法）、
  **TrackTimeline**（基础 / 自定义片段与轨道头 / 播放缩放吸附）、**Tree**（基础 / 过滤 / 多选与事件）；
- 每页末尾统一为 `API` 分节：`Attributes` / `Events` / `Instance`（有需要的再加「键盘」「样式钩子」）；
- 新增文档辅助类 `.doc-demo-row` / `-col` / `-label` / `-log` / `-slider`；
- docs e2e 回归升级为覆盖**所有组件页**：每页至少 2 个示例、示例数与源码面板数一致、存在 API 分节；
- 顺带修正文档里与源码不符的描述：`SliderRow` 的 `onReset`（实际只有 `reset` 事件）、
  `Toolbar` 的 `dropdown-select` 载荷（是 `{ tool: id }` 而非工具对象）、`Menu` 的 `auto_open`（预留未使用）。


### Tree 转正为常用组件

`Tree` 从 experimental 转为稳定组件（`Inspector` 仍为 experimental）。

#### Changed

- 去掉 `@ts-nocheck`：264 个类型错误清零，补 `TreeItemElement` / `TreeTitleElement` 等 DOM 扩展类型与全部方法签名，
  公开 API（36 个方法、事件名、CSS 类名、`Tree.INDENT`）保持不变。
- 纳入覆盖率统计（此前和 Inspector 一起被排除），并新增 `packages/tests/src/tree.test.ts`（25 条）。
- 文档：新增 [Tree 文档页](/components/tree) 与 live demo（展开折叠、选中、重命名、过滤、拖拽）；
  从 `docs/experimental.md`、`docs/components.md`、`docs/api-stability.md`、`docs/packages.md` 的实验性清单移除。

#### Fixed

- **折叠/展开整体不可用**：`_updateListBox` 调用了 `LiteBox` 上不存在的 `collapse()`，`expandItem` 调用不存在的 `setValue()`，
  `collapseItem` 里还有未声明的 `listbox` 变量（`ReferenceError`）；`collapsed_depth` 稍深就直接抛异常。
  现在展开/折叠直接切子容器 `ul.ltreeitemchildren` 的 `.hidden`，并补了折叠箭头（`has-children` / `is-collapsed`）与点击接线。
- **`filterByName` / `filterByRule`**：只扫顶层、不递归；`filterByRule` 引用了未定义的 `name`（一调用就 `ReferenceError`）；
  恢复分支把值赋给未声明的全局 `paddingLeft`。现在递归整棵子树，命中节点与祖先一起可见。
- **`getAncestors`** 把节点自己算进祖先；**`isAncestor`** 的比较方向是反的（导致 `moveItem` 的“不能移到后代下”失效）。
- **`updateItemId`** 只改元素 id，`data-item_id`、`ltreeitem-<id>` 类与 `node.data.id` 都没同步，`getItem(oldId)` 仍能命中。
- **子节点 DOM 结构**：旧实现把子节点平铺在 `root` 下（与 CSS `.litetree ul.ltreeitemchildren` 和文档结构不一致），
  展开/折叠/过滤无从落地；现在按 `li > .ltreeitemtitle + ul.ltreeitemchildren` 嵌套生成，`dataset.level` 与缩进保持不变。
- `removeItem` 在 `remove_children` 为假时保留旧语义（直接子节点上移一层）。

#### Why

实验性组件的判断标准是「API 会变 + 没类型 + 没测试 + 没文档」。Tree 在 10 多个应用里当文件树/大纲用，
实际调用面已经稳定；继续挂着 experimental 只会让使用者以为它随时会改。


### P2：TrackTimeline

#### Added

- `TrackTimeline`：多轨时间轴 —— 时间标尺 + 轨道 + 片段 + 播放头，支持**缩放**（每秒像素，保持锚点时间在屏幕上的位置）
  与**吸附**（默认 0.5s）。
- 片段交互：点击选中、水平拖动改位置（夹在 `[0, duration - 时长]`）、拖两端改时长（左端同时改起点，最小 0.1s）；
  拖拽期间就地更新几何，**松手才发一次** `clipmove` / `clipresize`（载荷带 `previous`，方便应用做撤销）。
- 锁定轨道 / 锁定片段仍可选中但不能拖。
- 播放：`play(from?)` / `pause()` / `toggle()`，`requestAnimationFrame` 驱动，到末尾自动停；播放时可选横向跟随播放头。
- 键盘：空格播放暂停、`←/→` 一个步长（`Shift` 为 1 秒）、`Home/End` 跳首尾、`Esc` 取消选中。
- 内容交给应用：`clip.content`（文字/HTML）、`renderClip(clip, host)`（缩略图、波形）、`renderTrackHeader(track, host)`（静音/独奏/锁定按钮）。
- 轨道头与标尺用 `position: sticky` 固定，因此**只有一个滚动容器**，不需要同步两个 `scrollLeft`。
- 上传 `formatTimecode(seconds, fps)` 工具函数（`HH:MM:SS:FF`）。

#### 增量（同日）

- `snapPoints`（数组或函数）+ `snapPx`：支持「吸附到片段边界 / 标记 / 播放头」，先试吸附点、再退到网格；
- `renderRulerExtra(host, timeline)`：标尺上的附加内容（标记、in/out 区间），每次重绘标尺后调用；
- 公开 `timeFromClientX(clientX)`，应用不用再自己拿 `#content` 的 rect 算时间。

#### Why

filmcraft 与 soundcraft 各写了一套「标尺刻度 + 轨道行 + 片段块 + 播放头 + 缩放」的几何与拖拽逻辑
（filmcraft 的 `renderTimeline` / `trackRow` / `clipBlock` 加起来三百多行），其中真正的重复是时间 ↔ 像素换算、
吸附、拖拽边界与键盘操作。组件把这部分收进来，片段里画什么仍归应用。


### P2：CommandPalette

#### Added

- `CommandPalette`：`Ctrl+K` 一类的命令搜索浮层 —— 全屏遮罩 + 输入框 + 结果列表，
  子序列模糊匹配（`fmt` 命中 `Format Document`）、命中字符高亮、`↑↓`/`Home`/`End`/`Enter`/`Esc` 键盘操作。
- 打分规则：连续命中、词首命中、开头命中加权，长文本轻微惩罚；空查询保持条目声明顺序。
- 条目可传函数每次打开/查询现算；`category`（分类路径渲染成「分类 › 命令」）、`keywords`（只参与匹配）、
  `shortcut`/`hint`（右侧）、`attrs`（测试钩子）、`disabled`、`run`。
- `score` 选项支持完全自定义排序；`maxResults`、`emptyText`、`footer`（可传 `null` 隐藏）、`container`（默认 `getRoot()`，兼容 Container 作用域）。
- 事件 `open` / `close` / `run` / `querychange`；方法 `open(query?)` / `close()` / `toggle()` / `setItems()` / `refresh()` / `setQuery()` / `runActive()`。

#### Changed

- anicraft 迁移到 `CommandPalette`：删掉 `src/palette.ts`（158 行本地实现，含自己的打分函数与键盘处理），
  `buildCommands()` 的 `Command` 模型一行没改，只加一层 `toPaletteItem()`；`Ctrl+K` 仍由应用绑定。
- `.ac-palette` 保留为皮肤类（118px 顶部位置、560px 宽度、深色面板），内部选择器改指 `.lg-command-palette__*`。

## 1.2.0 (2026-12-05)

### Added

- **`Container`（`.lg-container`）**：应用根容器。把主题 token、13px / 18.85px 排版基线、
  `box-sizing`、`user-select`、滚动条与拖拽态限制在容器子树里；`theme` 选项写 `data-lg-theme`，
  未设置时继承页面。
- `Container.activate()`：显式把容器登记为 `getRoot()` / `getContent()` / `getModalBackground()` 的目标，
  返回撤销函数；`dispose()` 撤销并移除。容器自带懒显示的 `.lg-modal-backdrop`。
- `@gausszhou/litegui-core`：`findContainer()`（穿透 Shadow DOM）、`setContainerState()`、
  `activateRootScope()`（撤销时只还原仍属于本次作用域的值）。
- `@gausszhou/litegui-components/container` 子路径入口与主入口导出。
- 文档站新增 [Container](/components/container) 页面与两个 demo（同页 dark/light、`activate()` 后的容器内 Dialog）。

### Changed

- 主题 token 改为 `@mixin lg-theme-dark` / `lg-theme-light`，锚点扩为四个：
  `:root`、`:root[data-lg-theme="light"]`、`.lg-container[data-lg-theme="dark|light"]`。
- 删除 34 条 `:root[data-lg-theme="light"] .lg-x` 祖先选择器覆盖，改为组件级 token
  （toolbar / timeline / text-editor / image-editor / node-editor / viewport）；
  组件只读取 token 并保留暗色兜底，暗/亮容器可嵌套。
- 新增 `--lg-line-height: 1.45`（13 × 1.45 = 18.85px）。
- `Split` / `NumberField` 的拖拽交互态优先写入最近容器（`data-lg-state`），
  没有容器时仍回退到原来的 `body` 类，未迁移应用行为不变。
- 文档站 demo 作用域从 `.lg-demo` 切到 `.lg-container`；`ComponentDemo` 新增 `theme` 属性。
- **18 个示例应用全部迁移到 `Container`**（逐个应用一个提交）：vscode、blender、photocraft、filmcraft、
  vectorcraft、lightcraft、cadcraft、gridcraft、wordcraft、pdfcraft、deckcraft、soundcraft、
  materialcraft、texturecraft、figcraft、anicraft、effectcraft、designcraft。
  每个应用在 `#app` 内创建容器、应用 DOM 渲染进 `container.root`，并在应用样式里让容器继承原有的
  字体/行高/颜色（designcraft 保留 11px / normal，其他应用保留各自的 11–13px 基线）。
- 视觉回归：迁移前后整页截图逐应用比对，16 个应用 AE=0；effectcraft / materialcraft / vectorcraft
  只有动态计数/画布区域少量像素差，无布局变化。
- 文档站 `/vue` 页的 11 个 demo 外层补 `lg-container`，与新的作用域一致。

### Fixed

- Shadow DOM 下浅色主题的组件级 token 现在从 `tokens.css` 的容器锚点继承；
  `build-elements-css.mjs` 会收集 `.lg-container[data-lg-theme]` 块，并从 shadow 样式中剔除容器选择器。
- 同页多应用/嵌套主题：主题以最近的锚点为准，不再依赖 `html` 祖先。

### Compatibility

- `LiteGUI.init()` 与 `.lg-app` / `.lg-app__wrap` / `.lg-app__main` 不变，属于 legacy API。
- `new Container()` 不写任何全局状态；只有 `activate()` 会登记全局根。
- 未迁移的 16 个应用零改动、零样式变化。


## 1.1.0 (2026-12-02)

自 `1.0.1` 起累积的版本：通用 UI 原语（P0）、P1 组件（PropertyPanel / ColorPicker / Toolbar v2 / Outliner）、
18 个示例应用的菜单与模态框迁移，以及 monorepo、BEM、Web Components、Vue 绑定等工程改造。以下按批次倒序排列。

### P2：MenuBar 落地到 9 个应用

#### Changed

- cadcraft / vectorcraft / figcraft / texturecraft / blender / photocraft / materialcraft / designcraft / anicraft
  的菜单栏逐个迁到 `MenuBar`，加上已在上一批迁移的 soundcraft，共 **10 个应用**不再各自手写标题循环。
- 每个应用的迁移套路一致：标题数组换成 `menus`，条目继续走应用自己的「现算」函数（禁用态、勾选态跟着文档状态），
  标题类名用 `itemClassName` 保留、弹层类名用 `menuOptions` 保留 —— **e2e 选择器全部未改**。
- 删掉的重复代码：anicraft 本地 109 行 `MenuBar` 实现、texturecraft 手工挂 `document` 监听清 `.is-open`、
  designcraft `onClick` 里的 `[data-menu]` 委托分支、各应用自己维护的「当前打开的菜单」状态。
- 打开态统一由组件写 `.is-active`（`aria-expanded` 同步），应用 CSS 把旧的 `.is-open` / `.active` 选择器对齐。

#### Not changed

- pdfcraft 的「Menu」是单个汉堡按钮 + 两级级联弹层（Photos 式），不是菜单栏结构，因此**有意不迁移**；
  它的临时弹层本来就跑在 `PopupMenu` 上。

### P2：MenuBar

#### Added

- `MenuBar`：桌面式菜单栏 —— 一行标题（`role="menubar"`），点开是 `PopupMenu`；再点关闭，
  **已经打开一个菜单时把鼠标移到别的标题上直接切过去**（Blender / VS Code 惯例），Esc 与外点关闭由 `PopupMenu` 兜住。
- 条目支持数组或「每次打开现算」的函数；`menuOptions` 统一弹层皮肤，单个菜单可覆盖；
  `itemClassName` 保留应用既有的标题类名，`getButton(id)` 供测试钩子用。
- 事件 `open` / `close`，回调式 `onOpen` / `onClose` / `onSelect`。

#### Changed

- soundcraft 迁移到 `MenuBar`：10 个菜单标题由组件生成，`openMenuFor()` / 菜单开关状态与 `.is-open` 手工管理全部删掉；
  `buildMenu()` 的条目模型不变，`popupMenuItems()` 适配一层即可；`.sc-menu-btn` 通过 `itemClassName` 保留，e2e 未改。
  右键 / 坐标锚定的临时菜单仍走 `openMenuAt()`（不是菜单栏条目）。

#### Why

18 个示例应用里有 11 个各写了一套「标题按钮 + 打开/关闭 + 悬停切换 + 外点关闭」，其中悬停切换几乎没人做全。
`MenuBar` 把这套交互惯例收到组件里，应用只描述「有哪些菜单、每个菜单的条目如何现算」。

### P1：DockPanel

#### Added

- `DockPanel`：停靠面板 —— 标签栏（可带图标）+ 内容区 + 可拖拽分隔条 + 折叠按钮。`side` 支持
  `left` / `right` / `bottom`，分隔条位置与拖拽方向随停靠边变化；`minSize` / `maxSize` 夹取，
  双击分隔条复位。
- 内容三种给法：`renderTab(id)` 懒渲染并缓存、`setContent(html | el)` 手动塞、`setTabContent(id, …)` 预置；
  字符串走 `innerHTML`，应用那种「面板返回多根节点」的写法不用再包容器。
- `extra` 槽位放标题栏右侧的应用信息（如 soundcraft 的 `Session: …`）；事件 `tabchange` / `resize` / `collapse`。
- 标签支持 `attrs`，用来保留应用既有契约（designcraft 的 `data-action="dock-tab"` 原样保留，e2e 未改）。
- 不传 `size` 时组件不写内联尺寸，交给父布局（grid/flex）决定；拖拽与折叠仍然可用。

#### Changed

- soundcraft 底部停靠迁移到 `DockPanel`：删掉 `renderBottomDock()` 里自建的分隔条 / 标签栏 / 折叠按钮与
  `drag.kind === "dock"` 的拖拽分支，改由组件派发 `resize` / `tabchange` / `collapse`；
  `Session: …` 提示走 `extra` 槽位，`.sc-dock` / `.sc-dock-tab` 类名与 `#sc-dock-body` 保留（e2e 未改）。
  收起仍然是「从插槽里摘掉」，从 View 菜单重新打开会恢复上次拖拽的高度。
- designcraft 右侧停靠面板迁移到 `DockPanel`：删掉 `renderDockTabs()` 与 `#dc-dock-tabs` / `#dc-dock-body`
  两个宿主节点、`data-action="dock-tab"` 的点击分支（组件接管），`dockTab` 状态由 `onTabChange` 同步。
  面板内容仍是 `dockPanelHtml(app)` 返回的一段 HTML。

#### Why

designcraft / soundcraft / pdfcraft 各写了一套「标签栏 + 内容区 + 滚动条」的 DOM 与切换逻辑；
`DockPanel` 把标签、尺寸拖拽、折叠这三件与应用无关的事收进来，应用的 `data-*` 契约与面板内容渲染保持原地。
### P1：deckcraft 迁移到 RibbonGroup（含 RibbonGallery 语义）

#### Changed

- `apps/deckcraft/src/ribbon.ts`（770 行）的 `largeButton / smallButton / toggleButton / menuToggle / menuButtonSmall /
  group / stack / separator` 拼字符串层换成组件：11 个标签页、约 90 个按钮由 `RibbonGroup` / `RibbonButton` 构建，
  标签栏也改由 `RibbonButton` 生成（保持 `.dc-tab` / `data-tab` / `aria-selected` 契约）。
- 应用自己的分发契约通过新加的 `RibbonButton.attrs` 保留：`{ "data-action": … }` / `{ "data-menu": … }`
  照旧写给应用的事件委托，`data-command` / `data-popup` 不受影响。
- 画廊（主题 / 版式 / 形状 / 过渡 / 动画 / 快速样式 / SmartArt / 表格尺寸）保持返回 HTML 字符串，
  在组里用 `addContent()` 挂载——它们是域内容（画布预览、主题缩略图），不适合塞进 `RibbonGallery`；
  `RibbonGallery` 提供的 `items` / `render()` 语义留给需要「网格 + 选中」的场景。
- `renderRibbon()` 返回 `{ tabs, body, groups }`，`renderAll()` 改用 `replaceChildren(tabs, body)`，
  滚动位置保持逻辑不变。

#### Fixed

- 组件 `.lg-ribbon-button--small` 的 `min-height: 22px` 会把应用 18px 高的小按钮撑高、压住组标题，
  应用侧补 `min-height: 0`；标签页同理（`tiny` 不渲染文字，改用 `small`）。

#### Why

deckcraft 的 ribbon 是两套字符串拼装里更大的一份，且带 8 种画廊；迁移后按钮的 hover/按下态、
图标尺寸、堆叠布局、组标题与折叠溢出都只有一份实现。

### P1：wordcraft 迁移到 RibbonGroup

#### Changed

- `apps/wordcraft/src/ribbon.ts`（523 行）里 6 个拼字符串的辅助函数（`attrs / large / small / tiny / stack / group`）
  与转义逻辑全部删除：10 个标签页、约 90 个按钮改由 `RibbonGroup` / `RibbonButton` 构建，
  `groupWith()` 一个简写覆盖「一个大按钮 + 一列小按钮」的常见形态。
- 字体组的两行（下拉框 + 6 个微型按钮）用 `addRow()` 混排元素与按钮，样式缩略图用 `addContent()` 保留原卡片。
- `main.ts` 的 `renderRibbonBody()` 改成 `replaceChildren(renderRibbon(...).root)`；
  `renderRibbon()` 现在返回 `{ root, groups }`。
- wordcraft 样式表跟着换选择器：`.wc-group__body` → `.wc-group .lg-ribbon-group__body`、
  `.wc-group__label` → `.lg-ribbon-group__label` + `__title`、`.wc-stack` → `.lg-ribbon-group__stack`、
  `.wc-rbtn__icon/__label` → `.lg-ribbon-button__icon/__label`；字体组的两行补 `min-width: 0`
  （否则 flex 会按 min-content 撑破 296px 的组宽）。
- e2e `wordcraft.spec.ts` 里唯一失效的选择器 `.wc-group__label` 改为 `.lg-ribbon-group__title`。

#### Fixed

- `RibbonButton` 的图标尺寸：应用只给 `viewBox` 的内联 SVG 会被按 300×150 渲染（看起来像黑方块），
  现在只给缺尺寸的 `<svg>` 补 `width/height`；顺带修掉正则把 `stroke-width="1.5"` 改成 `stroke-width="26"` 的问题。
- 大按钮的下拉箭头改为跟在文字后面（`Paste ▾`），不再单独占一行。

#### Why

两个 app 的 ribbon 各写一套 HTML 拼接，按钮的 hover/按下态、图标尺寸、堆叠布局都要各自维护；
迁移后这些行为只有一份实现，标注（`active`）与命令属性继续沿用应用既有的 `data-command` 契约。

### P1：RibbonGroup

#### Added

- 新增 `RibbonGroup`：功能区里的一个组（标题 + 内容区）。内容块支持大按钮、竖排小按钮堆叠、多行小按钮、
  自定义控件（字号框 / 下拉框 / 样式缩略图）、分隔线，以及画廊。
- 新增 `RibbonButton`：`large`（图标在上文字在下）/ `small` / `tiny` 三种尺寸，支持 `command` / `popup`
  数据属性（应用照旧用事件委托分发）、`menu` 箭头、`active`（同时写 `.is-active` 与 `aria-pressed`，
  复用应用现有选择器）、`disabled`、`swatch` 色块，`icon` 可以直接传内联 SVG 或已注册图标名。
- 新增 `RibbonGallery`：大按钮 + 网格弹层的画廊（主题缩略图、形状库、表格尺寸选择器）。
  `items` 走网格，`render()` 可完全自定义内容；弹层由 `Popover` 提供定位、外点关闭与 Esc；
  `container` 可控（嵌在模态框 / 作用域样式里时不会跑到 `body`），组内画廊默认继承组的容器。
- `collapsed` 折叠形态：整组变成「标题 + 箭头」，点开在浮层里展示**同一份** `body`
  （移动而非克隆，自定义控件里的输入值不丢），即窗口变窄时的溢出方案。
- 子路径 `@gausszhou/litegui-components/ribbon-group`；BEM `.lg-ribbon-group` / `.lg-ribbon-button` /
  `.lg-ribbon-gallery`，颜色走 `--lg-ribbon-*`；11 个单元测试；文档页 + live demo。

#### Why

deckcraft 的 `ribbon.ts`（770 行）与 wordcraft（523 行）各写了一套 `group / stack / large / small / tiny`
拼字符串的辅助函数，画廊（主题 / 形状 / 表格）也是各自手搓的浮层；把「组 + 按钮 + 画廊」收进组件后，
两边只需要声明「这个组有哪些命令」。

#### 待做

- deckcraft / wordcraft 的 ribbon 尚未切到组件（两边的标签栏与弹层分发仍是应用自己的状态）；
  迁移时保留 `data-command` / `data-popup` 与 `.is-active` 契约即可，e2e 选择器无需改动。

### P1：CurveEditor

#### Added

- 新增 `CurveEditor`：一条曲线的编辑原语，两种模式共用同一套坐标、拖拽与键盘逻辑。
  - `points`（影调曲线）：输入 → 输出映射，Fritsch–Carlson 单调三次插值（不过冲、不回勾），
    点击空白插点（`y` 取曲线当前值，插入时不跳变）、拖拽、双击删点、可选直方图背景。
  - `bezier`（缓动曲线）：cubic-bezier `x1, y1, x2, y2`，两个手柄 + 切线参考线，
    `allowOvershoot`（可运行时 `setAllowOvershoot()` 切换）让 y 超出 0..1，覆盖 `out-back` 这类过冲缓动。
- 交互：`Tab` / `Shift+Tab` 切手柄，方向键微调 1/128（`Shift` × 8），`Delete` / `Backspace` 删内部点；
  拖动中派发 `change`，一次编辑结束（松开指针 / 键盘抬起 / 双击删点）派发 `commit`。
- API：`getPoints` / `setPoints`、`getBezier` / `setBezier`、`getState` / `setState`、`sample(x)`、
  `addPoint` / `removePoint`、`reset`、`setHistogram`、`setMode`、`setSize` / `refresh`、`appendTo` / `destroy`。
- 纯函数导出：`sampleToneCurve` / `bezierEasing` / `normalizePoints` / `normalizeBezier` +
  `IDENTITY_POINTS` / `LINEAR_BEZIER`，应用可以在渲染循环里直接求值。
- 子路径 `@gausszhou/litegui-components/curve-editor`；BEM `.lg-curve-editor`（`__plot` / `__grid-line` /
  `__histogram` / `__curve` / `__handle` / `__readout`），颜色走 `--lg-curve-editor-*`。
- 文档页 + live demo（Master/R/G/B 通道、预设、过冲切换），画廊与侧栏补上 `CurveEditor`。

#### Changed

- **`apps/photocraft`**：删掉 `curves.ts`（325 行自研 canvas 曲线面板），Curves 面板改用 `CurveEditor`；
  `#curves-canvas[data-points]` 与 `#curves-readout` 的对外契约保持不变。

#### Why

photocraft 的 `CurvesPanel`、anicraft 的 `drawEaseCurve`、filmcraft 的 `drawCurves` 各写了一份曲线绘制、
命中测试与插值；曲线是影调 / 动画共用的交互，收进组件后应用只负责「这条曲线代表什么」。

### P1：CanvasViewport

#### Added

- 新增 `CanvasViewport`：2D 画布视图原语，收敛平移、以光标为锚点缩放、适合窗口（尺寸变化后持续自适应）、
  100%、坐标换算与 overlay 插槽；内容（图片 / `<canvas>` / DOM 图层）由应用放进 `stage`。
- 交互：中键 / 左键 / 空格拖拽平移（按钮、输入框、`[data-lg-viewport-no-pan]` 上不抢事件）、滚轮缩放、
  双击在「适合窗口 / 100%」间切换、`+` `-` `0` `1` 快捷键；拖拽结束会吞掉随之而来的 `click`。
- API：`setZoom(value, { anchor })`、`zoomIn` / `zoomOut`、`fit`、`reset`、`setPan`、
  `getState` / `setState`、`screenToContent` / `contentToScreen`、`setContentSize` / `refreshContentSize`、
  `addOverlay(el, "viewport" | "content")`、`setBackground`、`destroy`。
- 事件 `view` / `zoom` / `pan` / `resize`，并提供 `onViewChange` / `onZoom` / `onPan` / `onResize` 回调。
- 子路径导出 `@gausszhou/litegui-components/canvas-viewport`；BEM `.lg-canvas-viewport`，
  背景由 `data-background` 切换 grid / checker / plain，颜色走 `--lg-canvas-viewport-*` 变量。

#### Changed

- `ImageEditor` 改为 `CanvasViewport` 的薄封装：公开 API（`setSource` / `setZoom` / `fit` / `resetView` 与
  `zoom` 事件）和 `.lg-image-editor*` 类名保持不变，`.lg-image-editor__viewport` 现在同时是 `.lg-canvas-viewport` 根。
- `panButton` → `panButtons`（默认 `[1]`），新增 `canStartPan(event, viewport)`：应用可以让中键/右键始终平移，
  只在放大后才用左键。
- 新增 `setZoomRange(min, max)`，缩放范围可以随自适应比例动态收紧（lightcraft 用 `适合 × 0.4 ~ 6×`）。
- 滚轮改为连续系数 `zoomStep^(−deltaY / 100)`，触控板手感接近原生，鼠标单格仍是一档。
- `refreshContentSize(force?)` 不再反测显式给出的内容尺寸：内容位于被缩放的舞台里，
  `getBoundingClientRect()` 返回的是缩放后尺寸，反测会把「适合窗口」算成 100% 并越缩越小。
- **`apps/lightcraft`**：显影画布的滚轮缩放 / 拖拽平移 / 适合 / 双击切换改由 `CanvasViewport` 承担，
  遮罩几何、对比分割线与三张 overlay 画布仍留在应用；lightcraft 5 项 e2e 全绿。

#### Why

lightcraft 的 `viewer.ts`（401 行）、photocraft 的 `workspace.ts`（362 行）与库里的 `ImageEditor`
各写了一份同样的视图数学；视图层收进组件后，应用只负责内容和领域交互。

photocraft 的 `workspace.ts` 是单 canvas 逐帧重绘（任意缩放都保持锐利），换成 DOM 变换会牺牲锐度，
因此这一版只迁移 lightcraft，photocraft 留待评估。

### Modal v2

#### Added

- `ModalOptions.icon`：标题左侧图标（SVG/HTML 字符串或元素），配套 `setIcon()` 与 `.lg-modal__icon`。
- `ModalOptions.footer`：自定义页脚内容（`string | HTMLElement | HTMLElement[]`），排在 `actions` 之前，配套 `setFooter()`。
- `ModalOptions.cardClassName`：只作用在卡片上的类名——应用的皮肤通常落在卡片而不是遮罩层。
- `ModalOptions.onMount`：内容挂载完成回调（传入实例），用于绑定表单事件，替代各应用自己的 `onMount`。

#### Changed

- 6 个应用的模态框全部改为委托 `Modal`：`anicraft` / `designcraft` / `materialcraft` /
  `texturecraft` / `effectcraft` / `gridcraft`。各应用只保留自己的 `openModal` 包装签名与
  `.lg-modal*` 类名皮肤，外点关闭、Esc 栈、焦点陷阱、焦点归还全部交给组件。
- 迁移中修复 `texturecraft` 的点击穿透：父层 `.tc-modal-layer` 是 `pointer-events: none`，
  旧遮罩自己声明了 `auto`，新遮罩需要显式恢复，否则弹窗不可点击（e2e 抓到）。

#### Why

6 个应用手写 `openModal`（anicraft / designcraft / materialcraft / texturecraft / effectcraft / gridcraft），
需要的能力正好是这四项：header 图标、自定义 footer、卡片级皮肤类、挂载回调。
补齐后即可逐个迁移，其余行为（焦点陷阱、栈式 Esc、遮罩关闭）组件里本来就有。

### 应用迁移第八批 · 菜单收口

#### Added

- `PopupMenuOptions.submenuTrigger`：`click`（默认）/ `hover`，桌面应用常见的悬停展开子菜单（120ms 延迟）。
- `PopupMenu` 子菜单继承父菜单的 `className` / `minWidth` / `submenuTrigger`，皮肤不再需要重复声明。
- `PopupMenu` 打开后若焦点被 click 默认动作还给触发按钮，会在下一轮事件循环抢回菜单，修复「点开菜单后方向键无响应」。

#### Changed

- `apps/vscode`：`.app-menu-flyout`（200+ 行，自研键盘导航 + 5 种锚点定位）→ `PopupMenu`；
  定位改为 `placement` + `.app-flyout--{titlebar,app,sidebar,status,default}` 皮肤类，
  键盘导航/Esc/子菜单收起交给组件。
- **`PopupMenu` 至此覆盖 18 / 18 个应用中全部有菜单的 16 个**（其余 2 个无菜单）。

### 应用迁移第七批

#### Changed

- `apps/blender`：`.be-popup` → `PopupMenu`，菜单项键盘可达，`data-menu` 触发点不变。
- `apps/photocraft`：`.pc-popup` → `PopupMenu`，勾选项与锚点 active 态由组件 close 事件回写。
- `apps/cadcraft`：`.cad-popup`（含 11 项菜单栏）→ `PopupMenu`，移除自维护的外点关闭监听。
- `apps/filmcraft`：`.fc-menu` → `PopupMenu`；`toast()` → `ToastHost`。
- `apps/soundcraft`：`.sc-menu` → `PopupMenu`，`divider` → `separator`、快捷键右对齐保持。
- `PopupMenu` 至此覆盖 15 / 18 个应用，仅 vscode 的 flyout 仍是自研实现。

### 应用迁移第六批

#### Added

- `PopupMenuItem.swatchGrid`：多列色块网格块（`colors` / `columns` / `onSelect`），用于填充、边框等颜色菜单。

#### Changed

- `apps/vectorcraft`：`toast()` → `ToastHost`（第四批遗漏的 toast，随菜单一起收口）。
- `apps/gridcraft`：`menu.ts` 整体改为委托 `PopupMenu`（表头、色板、子菜单、`sticky`→`keepOpen` 全部映射）；`initMenus()` 变为空实现，外点/Esc/resize 由组件统一处理；e2e 选择器改用组件类名。

### 应用迁移第五批

#### Added

- `PopupMenuItem.swatch`：行首色块（颜色菜单）。
- `PopupMenuItem.checkPosition`：勾选标记放在行首或行尾，默认行首。

#### Changed

- `apps/effectcraft`：`toggleMenu` / `openAddLayerPop` 改为 `PopupMenu`，并移除与组件 action 重复的委托点击分支（原先会重复执行菜单命令）；`toast()` → `ToastHost`。
- `apps/wordcraft`：`openPopup` → `PopupMenu`，保留 `data-command` / `data-value` 与锚点高亮状态；`toast()` → `ToastHost`，删除不再使用的 `#toast` 容器。
- 两个应用的 e2e 菜单选择器改用组件类名。

### 应用迁移第四批

#### Added

- `PopupMenuItem.attrs`：把附加属性写到菜单行元素上，便于测试钩子/自动化标记（vectorcraft 用它保留 `data-command`）。

#### Changed

- `apps/vectorcraft`：`buildMenu` / `positionMenu` 换成返回 `PopupMenu` 的 `createMenu`；菜单关闭事件回写锚点高亮状态。
- `apps/designcraft`：`openPopover` → `PopupMenu`，`toast()` → `ToastHost`。
- 两个应用的 e2e 菜单选择器改用组件类名。

### 应用迁移第三批

#### Added

- `PopupMenuItem.hint`：标签后的次要说明文本（`.lg-popup-menu__hint`），供 pdfcraft 的 `hint` 与 deckcraft 的 `sublabel` 承接。

#### Changed

- `apps/pdfcraft` / `apps/figcraft` / `apps/deckcraft`：弹出菜单改为 `PopupMenu`，`toast()` 改为 `ToastHost`；保留各应用原签名（`PopupItem` / `MenuItem` / `MenuItemSpec`），调用点零改动。
- deckcraft：`closeSurface()` / `isSurfaceOpen()` 现在同时覆盖菜单与弹出面板，Esc 与外部点击行为保持一致。

### 应用迁移第二批

#### Changed

- `apps/lightcraft` / `apps/materialcraft` / `apps/texturecraft`：弹出菜单改为 `PopupMenu`，`toast()` 改为 `ToastHost`。保留各应用原有的 `MenuItemSpec` / `MenuEntry` / `toast()` 签名，调用点零改动；皮肤改为对 `.lg-popup-menu*` / `.lg-toast*` 的类名覆盖。
- `PopupMenu` 的 `className` 现在同时作用于浮层与菜单根，应用可一次接管外框与条目样式。
- 移除 texturecraft 中永远匹配不到的 `[data-theme="light"] .tc-menu-pop` 覆盖（菜单挂载在 `body`，祖先选择器不成立）。


### P1：Outliner

#### Added

- `Outliner`：图层 / 对象树组件。缩进层级、展开折叠、图标或 20×20 缩略图（`paintThumb`）、行内开关（默认可见 + 锁定，可自定义）、单选/多选/无选择、双击重命名、过滤（保留命中祖先链）、可选拖拽重排、↑↓/←→/Enter/Space 键盘导航；`updateNode` / `refreshNode` 支持增量更新。
- 新增 `./outliner` 子路径入口、文档页与 live demo；组件画廊 29 个入口。


### P1：Toolbar v2

#### Added

- `Toolbar` v2：`groups` 分组与组间分隔线、`type`（`toggle`/`button`/`dropdown`）、`disabled` / `badge` / `size`、`updateTool()` 增量更新、可选 `overflow` 溢出收纳。1.0 的 `tools` + `active` + `setTools` / `setActive` / `getTools` 用法完全兼容。
- 新增 Toolbar 文档页与 live demo（此前该组件无文档）；组件画廊 28 个入口。


### P1：PropertyPanel

#### Added

- `PropertyPanel`：schema 驱动的属性面板。`sections[].fields[]` 支持 number（NumberField 拖拽）、slider（SliderRow）、color（色块 + hex）、select、toggle、text、textarea、vector、readonly、custom 十类字段；提供折叠分组、`visible(values)` 条件显示、过滤、双列布局、字段复位、change/commit 两段式、`setValues` / `updateField` / `setDisabled` / `setSectionCollapsed`。
- 新增 `./property-panel` 子路径入口、文档页与 live demo；组件画廊 26 个入口。

#### Added（ColorPicker）

- `ColorPicker`：取色浮层（hex 输入、最近使用、分组色板、系统取色器入口），基于 `Popover`，只输出 `#rrggbb`；`openColorPicker()` 便捷函数。
- `SwatchGrid`：独立色板网格（选中态、列数、点击回调），可单独嵌入面板。
- 新增 `./color-picker` 子路径入口与文档页；组件画廊 27 个入口。


### 通用 UI 原语 P0

基于 18 个示例应用的 UI 复用盘点（`ROADMAP.md` §10）新增一批轻量原语，行为进库、皮肤由 `--lg-*` token 覆写。

#### Added

- `Toast` / `ToastHost`：语气（info/success/warning/danger）、自动消失、同 id 去重、最大可见数、关闭按钮、默认单例（`toast()`）。
- `Popover`：锚定浮层基础件，碰撞翻转、视口夹取、外点/Esc 关闭、滚动/缩放跟随。
- `PopupMenu`：声明式条目（图标/勾选/快捷键/禁用/危险/分组标题/分隔/子菜单），↑↓/Home/End/Enter/←→/Esc 键盘导航，嵌套菜单统一关闭。
- `Modal`：轻量模态框（遮罩、栈式 Esc、焦点陷阱、页脚 actions），并提供 `confirm()` / `prompt()` Promise 形式。
- `NumberField`：可拖拽数值输入（scrub 实时预览 + 松手提交、方向键步进、精度/单位/范围）。
- `SliderRow`：标签 + 滑块 + 数值框 + 复位，滑块与数值框双向同步。
- `Icons`：约 50 个 24×24 内置图标 + `registerIcons()` 覆盖机制，输出 SVG 字符串或元素。
- `HistoryStore`（`@gausszhou/litegui-core`）：泛型快照式 undo/redo，支持 limit、合并当前条目（`replaceTop`）与跳转。
- 新增 7 个按组件入口与 `package.json` 子路径：`/toast`、`/popover`、`/popup-menu`、`/modal`、`/number-field`、`/slider-row`、`/icons`。

#### Changed

- `StatusBar` 新增 items API：`addItem` / `updateItem` / `removeItem` / `getItem` / `itemIds`，支持图标、排序、左右对齐与点击；`setLeft` / `setRight` 等旧用法不变。
- `Split` 默认开启可拖拽分栏：相邻栏之间插入 `.lg-split__bar`（0 宽、4px 命中区），拖动/方向键（Shift ×5）/双击均分，新增 `resizable`、`barSize`、`minSectionSize`、`onResize`、`setSizes` / `getSizes`；`resizable: false` 恢复旧布局。
- 文档站新增 7 个组件页与对应 live demo，组件画廊 25 个入口。

#### Changed（迁移试点）

- `apps/vscode`：`.app-toast` 手写实现改为 `ToastHost`（保留 `.app-toast` 类名做皮肤，e2e 不变）。
- `apps/anicraft`：`openMenu` / `closeMenu` / `isMenuOpen` 委托 `PopupMenu`，`toast()` 委托 `ToastHost`；调用点零改动，旧 `.ac-menu*` / `.ac-toast` 规则替换为组件类名覆盖，删除约 200 行重复实现。
- `PopupMenu` 关闭后从 DOM 移除，避免反复打开残留隐藏节点。

#### Fixed

- ESLint 忽略历史构建产物 `lib/`。

### AniCraft 示例

#### Added

- 新增 `apps/anicraft`：参考 ArtCraft AniCraft（https://getartcraft.com/apps/anicraft）的 2D 矢量动画工作台。舞台用 Canvas 绘制黄昏山丘示例场景（天空渐变、太阳、星星与弹跳小球），提供选择/子选择/自由变换、套索、钢笔、文本、直线、矩形、椭圆、多角星、铅笔、刷子、油漆桶、吸管、橡皮擦、抓手与缩放工具。
- 时间轴支持图层列、帧格、关键帧/空白关键帧、帧区间选择、播放头拖拽、时间轴缩放，以及经典补间与 8 个缓动预设 + 可拖拽控制点的自定义贝塞尔缓动曲线；补间在舞台上实时插值（位置、缩放、旋转、透明度）。
- 右侧面板：Properties（文档尺寸/帧率、形状与符号实例属性、关键帧与缓动曲线）、Align（六向对齐与 To stage）、Library（符号库与放置到舞台）、History（可回溯的历史步骤）。
- 菜单栏（File/Edit/View/Insert/Modify/Control/Window/Help）、Ctrl+K 命令面板、快捷键（F5/F6/F7/F8、Enter 播放、`,`/`.` 逐帧等）、撤销/重做、洋葱皮、`.anicraft` 工程保存/打开以及 PNG/SVG/PNG 序列导出。
- 新增 Playwright e2e（`packages/tests/e2e/anicraft.spec.ts`），并接入 `pages:build`、根脚本 `dev:anicraft`、README/文档示例列表与 Playwright dev server。

### DesignCraft 示例

#### Added

- 新增 `apps/designcraft`：参考 ArtCraft DesignCraft（https://getartcraft.com/apps/designcraft）的页面排版与出版工作台。包含跨页/单页视图、A-Master/B-Text 主页、串接文本框与串接线、段落/字符/对象样式、CMYK 与专色色板、文本绕排、标尺与基线网格、标尺吸附选择、创建/移动/缩放文本与图形框、故事编辑器、主页应用、图层与页面缩略图、撤销重做、`.designcraft` 文档保存与打开，以及导出工作区。
- 排版引擎 `src/text.ts`：逐字符样式分段、字典式与启发式断字、Knuth–Plass 逐段合成、单行合成回退、光学边距悬挂、基线网格对齐、文本绕排（矩形）与跨框/跨栏串接；同一条合成结果同时驱动画布与 PDF，保证换行一致。
- 导出：手写 PDF 生成器 `src/pdf.ts` 输出可选文字、CMYK/专色 Separation、出血、裁切线、嵌图，以及 Print / PDF/X-4 / PDF/A-2b 预设；同时支持 PNG、HTML、纯文本与 `.designcraft` 包导出。
- 新增 Playwright e2e（`packages/tests/e2e/designcraft.spec.ts`），并接入 `pages:build`、根脚本 `dev:designcraft` 与 Playwright dev server。
- 通过 `window.designcraft.run()` 暴露 JSON 控制通道（文档查询、选中、改框、改文、样式、绕排、合成统计、缩放、加页），并内置 Agent 控制台对话框。

### FigCraft 示例

#### Added

- 新增 `apps/figcraft`：参考 ArtCraft FigCraft（https://getartcraft.com/apps/figcraft）的界面设计与原型工作台。画布支持多画板、缩放/平移、框选、拖拽/缩放手柄、旋转、智能参考线、画板标题与评论图钉；右侧检查器提供对齐分布、位置尺寸与 Fill/Hug/Fixed 尺寸模式、约束、自动布局（横纵向、换行、网格、间距与内边距、布局网格）、外观、填充/描边/效果、文字排版、组件实例变体属性与文本覆盖，以及原型/开发面板。
- 文档模型为可序列化的节点树（页面 → 画板/编组/组件 → 形状、文本、实例），支持组件与组件集变体、颜色变量与明暗模式、实例覆盖、原型交互和 `.figcraft.json` 保存/打开。
- Ridgeline 登山应用示例文档：浅色/深色首页、路线详情、按钮九变体（3 风格 × 3 状态）、难度徽章、开关、搜索框、图标组件以及首页 → 详情 → 返回的原型流程。
- 开发模式：画布间距标注与注释，Inspect 面板生成 CSS / React / Tailwind / HTML 代码，支持 SVG / PNG@2x 导出与复制 SVG。
- 原型演示：可缩放设备外框、热区高亮、溶解/滑入过渡、返回栈与键盘导航。
- 新增 Playwright e2e（`packages/tests/e2e/figcraft.spec.ts`），并接入 `pages:build`、根脚本 `dev:figcraft` 与 Playwright dev server。

#### Changed

- 顶栏使用 LiteGUI `HeaderBar`；其余画布、面板与浮层为自绘，主题 token 与 VectorCraft/FilmCraft 保持一致（`--lg-*` 映射）。

### TextureCraft 示例

#### Added

- 新增 `apps/texturecraft`：参考 ArtCraft TextureCraft（https://getartcraft.com/apps/texturecraft）的 3D 纹理绘制工作台。WebGL2 程序化复古电视模型（圆角壳体、屏幕玻璃、橙色旋钮、镀铬提手、底座与散热孔），支持轨道/平移/缩放、`F` 取景、`Shift`+右键转灯；笔刷按世界坐标投影到 UV 岛，因此笔画可以跨 UV 缝；包含 Paint/Eraser/Fill/Picker 工具、对称绘制、尺寸/流量/描边不透明度/间距滑杆、图层与蒙版/生成器/组、颜色/粗糙度/金属度/高度通道、纹理集列表与设置、填充层属性、烘焙模式（纹理集/网格贴图/公共参数/进度）、路径追踪风格渲染模式（采样/反弹/降噪与渲染导出）、PNG 纹理导出对话框、项目保存/打开（`.tcraft.json`）、深浅主题、菜单、右键菜单、快捷键与命令式状态栏/Toast。
- 初始示例包含 3 个纹理集（Plastic shell / Carry handle / Knobs and chrome）与 1024 工作分辨率下的 13 层堆栈（Crayon doodle 组：绿/红/黄蜡笔填充 + 蒙版笔触；Wear and dirt 组：Specks + Sparse/Invert；Charcoal face 与 Cream plastic 底层），蜡笔涂鸦、斑点与正面炭黑面板均由 Canvas 程序化绘制，无外部图片依赖；纹理集内层堆栈可编辑并实时反映到 WebGL2 视口与 2D UV 视图。
- 新增 Playwright e2e（`packages/tests/e2e/texturecraft.spec.ts`），并接入 `pages:build`、根脚本 `dev:texturecraft`（http://127.0.0.1:5185/）与 Playwright dev server。
- 当浏览器无法创建 WebGL2 上下文（如没有 GPU/WebGL 的 CI Firefox）时，3D 视口自动降级为 Canvas 2D 预览并禁用 3D 绘制，图层、2D 视图、烘焙与导出仍可用；e2e 增加对应降级用例与跳过逻辑。

#### Changed

- 顶部栏复用 LiteGUI 的 `HeaderBar`，其余控件（工具架、资产架、图层树、属性面板、导出/新建项目对话框、菜单与滑杆）为自绘，沿用仓库的 `--lg-*` 主题 token 并新增 `--tc-*` 变量。

### MaterialCraft 示例

#### Added

- 新增 `apps/materialcraft`：参考 ArtCraft MaterialCraft（https://getartcraft.com/apps/materialcraft）的节点式程序化材质编辑器。CPU 引擎按节点图求值并做内容寻址缓存，支持 Perlin / 白噪声 / Voronoi（Cells 1/2）、砖墙、石板、木纹、编织等生成器，以及 Levels、HSL、Blend、Blur、Warp、Transform、Tiling、Normal、AO、Curvature、Gradient Map、Channel Extract 等滤镜与 PBR 输出节点；节点缩略图、2D 通道预览与直方图、可环绕的 3D 圆角立方体 PBR 预览随参数实时更新。
- 内置 12 个新建模板（空图、PBR 输出、砖墙、石板、木地板、喷漆金属、锈蚀金属、熔岩、抛光大理石、藤编、织物、苔藓地面）与 6 张示例图；支持包/图的增删改、撤销重做、自动布局、节点搜索面板、`.mcpack` 包导入导出、`.mcmat` 材质描述与 PBR 贴图 PNG 导出、本地自动保存。
- 复用 LiteGUI 的 `HeaderBar` 与 `StatusBar`，其余界面（资源管理器、节点库、节点图、2D/3D 视图、属性面板、对话框）为自绘，沿用 VectorCraft / LightCraft 的主题 token（`--lg-*` 映射）。
- 新增 Playwright e2e（`packages/tests/e2e/materialcraft.spec.ts`），并接入 `pages:build`、根脚本 `dev:materialcraft` 与 Playwright dev server。

### SoundCraft 示例

#### Added

- 新增 `apps/soundcraft`：参考 ArtCraft SoundCraft（https://getartcraft.com/apps/soundcraft）的数字音频工作站示例，含 Edit/Mix 双视窗、多轨波形与 MIDI 片段、Bars|Beats/Min:Secs 多层标尺、标记与内存位置、片段拖拽/裁切/分离/复制、音量与声像自动化、调音台（Inserts/Sends/IO/Pan/Fader/电平表）、底部 MIDI 编辑器（钢琴卷帘、力度泳道、量化与移调）、EQ 7-Band 插件窗、7.1.4 环绕声像器、Big Counter、撤销历史与 `.scraft.json` 会话存取。
- 新增内置演示工程 “Midnight Groove”（104 BPM、24 小节、9 轨），由 `src/engine.ts` 用纯 JS 合成鼓、贝斯、Pad 与两轨 MIDI 乐器，并通过 Web Audio 实时播放；片段波形与电平表复用同一套包络模型，`Bounce Mix` 可导出 24-bit WAV。
- 新增 Playwright e2e（`packages/tests/e2e/soundcraft.spec.ts`），并接入 `pages:build`、根脚本 `dev:soundcraft` 与 Playwright dev server。

### DeckCraft 示例

#### Added

- 新增 `apps/deckcraft`：参考 ArtCraft DeckCraft（https://getartcraft.com/apps/deckcraft）的幻灯片演示编辑器。包含 10 个 Ribbon 标签与上下文「Shape Format」标签、11 种版式、8 套主题、37 种内置形状、文本/形状/图片/图表/表格元素、渐变与阴影、对齐参考线、拖拽/缩放/旋转、双击改字、自由绘制、撤销重做。
- 实现幻灯片导航（按节分组、折叠、搜索、拖拽排序）、排序视图、阅读视图、备注面板、格式面板（填充/渐变/线条/效果/文本/大小与位置/排列/动画）、放映模式（Fade/Push/Wipe/Morph/Split/Cover/Zoom 切换与逐元素入场）以及演讲者视图（下一张、备注、计时、暂停/重置、全部幻灯片）。
- 文件能力：`.deckcraft` JSON 保存/打开、当前页/全部页 PNG 导出、打印/PDF、大纲 `.txt` 导出；示例演示文稿「Northern Lights」共 8 页，含图表、表格与两栏清单。
- 新增 Playwright e2e（`packages/tests/e2e/deckcraft.spec.ts`），并接入 `pages:build`、根脚本 `dev:deckcraft` 与 Playwright dev server。

#### Notes

- 仅使用 Canvas 2D 与原生 DOM，无额外运行时依赖；幻灯片内容与界面主题都可实时编辑。

### apps/pdfcraft

#### Added

- 新增 `apps/pdfcraft`：PdfCraft 风格的 PDF 工作台，内置 13 页程序化生成的 `pdfcraft-showcase.pdf` 与 4 页 `field-notes.pdf`，参考 [PdfCraft](https://getartcraft.com/apps/pdfcraft) 的信息架构与视觉语言（独立实现，非官方构建）。
- 阅读：连续 / 单页 / 双页布局、Read 模式、缩放与适配、页码跳转、明暗主题、浮动页面控件。
- 页面：缩略图整理器（多选、旋转、删除、插入空白、复制、拖动排序）、撤销重做、提取 / 拆分 / 合并文档与多标签。
- 批注：划词弹层（高亮 / 下划线 / 批注 / 复制）、评论线程与回复、解决与删除；批注按原文锚定，页面重排后仍可定位。
- 表单：13 个可交互字段、Fields 面板、字段高亮、清空表单；表单值随文档保存。
- 搜索：⌘F 即输即搜、匹配高亮、逐条跳转、侧栏结果列表；⌘K 命令面板与完整菜单 / 快捷键。
- 文档：属性、保护、压缩、OCR、签章、证书、打印等对话框；文档属性可编辑。
- 导出：零依赖 PDF 写入器，按当前页序与旋转生成真实可打开的 PDF（含元数据与页码）。
- 接入根脚本 `dev:pdfcraft`、Pages 构建、README / 示例文档与 Playwright e2e（5182）。

### WordCraft 示例

#### Added

- 新增 `apps/wordcraft`：WordCraft 风格文字处理工作台。包含功能区（Home / Insert / Draw / Design / Layout / References / Mailings / Review / View / Help）、样式库、两页 A4 文档、导航窗格、查找替换、批注与边栏、修订标记与接受/拒绝、目录、脚注、参考文献、页面设置、深色模式、缩放、阅读/专注模式与墨迹批注。
- 示例通过 `HeaderBar` / `StatusBar` 复用 LiteGUI 组件，其余交互使用原生 DOM 与 TypeScript 实现；新增 Playwright 用例覆盖挂载、功能区、格式化、修订、批注、查找、布局、深色模式、目录与 Backstage。
- 接入 `pnpm dev:wordcraft`、Pages 构建、README / 文档与 E2E 端口（5183）。

### GridCraft 示例应用

#### Added

- 新增 `apps/gridcraft`：GridCraft 风格的 Excel 桌面工作台示例，包含功能区（Home / Insert / Page Layout / Formulas / Data / Review / View / Automate）、名称框与公式栏、工作表标签、条件格式、表格筛选、图表（柱/条/线/饼/环/面积/散点）、迷你图、数据透视表字段面板、格式图表面板、查找替换、格式单元格和撤销/重做。
- 内置 60+ 工作表函数与跨表引用，示例工作簿含 Sales / Budget / Grades / Data / Pivot 五张表；`SUBTOTAL` 支持表格汇总行。
- 新增 `pnpm dev:gridcraft`（5184）与 Pages 产物 `dist/gridcraft`，补充 Playwright e2e 用例 `gridcraft.spec.ts`。

### CADCraft 示例应用

#### Added

- 新增 `apps/cadcraft`：仿 CAD 制图工作台的 LiteGUI 示例，包含快速工具栏、文件页签、菜单栏、Tool Sets、模型/图纸空间画布、Layers 与 Properties 面板、命令历史与布局页签。
- 命令引擎支持 `LINE`/`PLINE`/`RECTANG`/`POLYGON`/`CIRCLE`/`ARC`/`ELLIPSE`/`POINT`/`TEXT`/`LEADER`/`HATCH`/`INSERT` 与 `MOVE`/`COPY`/`ROTATE`/`SCALE`/`MIRROR`/`OFFSET`/`ERASE`，以及线性/对齐/半径标注、对象捕捉、极轴/正交、直接距离输入、窗口选择、撤销/重做。
- 示例图纸包含 12 000 × 8 000 mm 公寓平面、墙体填充、门窗图块、家具图块、尺寸标注、引线、房间明细表，以及 A1/A3 两张图纸空间布局。
- 支持 Layers 面板与图层管理器、Properties 编辑、PNG 出图与 DXF 导出；新增 `packages/tests/e2e/cadcraft.spec.ts` 覆盖外壳、命令、图层、布局与导出流程。

### LightCraft 示例

#### Added

- 新增 `apps/lightcraft`：参考 ArtCraft LightCraft（https://getartcraft.com/apps/lightcraft）的照片图库与非破坏性显影工作台。图库视图提供相册/日期/评分筛选、搜索、缩略图网格与胶片条；显影视图提供 CPU 显影管线（白平衡、曝光、高光/阴影、黑白场、色调曲线、8 色带色彩混合器、三向颜色分级、纹理/清晰度/去雾、锐化/降噪、暗角与颗粒）、线性/径向/天空/主体遮罩与遮罩再调整、实时 RGB 直方图、按住 `\` 的前后分屏对比，以及按原始分辨率导出 JPEG/PNG 与本地图片导入。
- 24 张演示照片由 Canvas 程序化绘制（`src/photos.ts`，无外部图片依赖），覆盖群山、海岸、沙漠、花园、夜空等相册，并带模拟的相机/镜头/曝光元数据。
- 新增 Playwright e2e 覆盖（`packages/tests/e2e/lightcraft.spec.ts`），并接入 `pages:build`、根脚本 `dev:lightcraft` 与 Playwright dev server。

#### Changed

- 显影面板复用 LiteGUI 的 `HeaderBar` 与 `Toolbar`（右侧模块栏），其余控件为自绘滑杆、曲线、色轮与直方图，保持与 VectorCraft 一致的主题 token（`--lg-*`）。

### EffectCraft 示例

#### Added

- 新增 `apps/effectcraft`：参考 EffectCraft 的动态图形与视觉特效合成示例，包含合成/预合成、九类图层、贝塞尔/缓动/定格关键帧与曲线编辑器、表达式（wiggle/loopOut/linear/ease/clamp）、效果库、3D 相机与灯光（景深、软阴影）、渲染队列与 PNG/JSON 导出。
- 新增 Playwright e2e（`packages/tests/e2e/effectcraft.spec.ts`），并接入 `pages:build`、根脚本 `dev:effectcraft` 与 Playwright dev server。

### FilmCraft 示例

#### Added

- 新增 `apps/filmcraft`：参考 FilmCraft 的非线性视频剪辑示例，包含源/节目监视器、多轨时间线、剪辑/波纹/滑移/滑动/变速/剃刀/标题工具、关键帧、Lumetri 调色与波形/矢量示波器、媒体导入及 SVG/PNG 导出。
- 新增 Playwright e2e（`packages/tests/e2e/filmcraft.spec.ts`），并接入 `pages:build`、根脚本 `dev:filmcraft` 与 Playwright dev server。
### Viewport 组件化

#### Added

- 新增 `Viewport` 组件：把 Blender app 里的 `apps/blender/src/viewport.ts` 抽到 `packages/components`，统一为 `.lg-viewport` BEM 结构，支持轨道/平移/缩放、对象点选、变换 gizmo、编辑模式、笔刷光标与 `snapshot()`。
- 新增事件 API：`select`、`status`、`change`、`context-menu`、`transform`；选中状态由组件持有，`setSelected()` 只做程序化同步，不派发事件。
- 新增子路径导出 `@gausszhou/litegui-components/viewport`，并在主入口导出 `Viewport` 与 `ViewportObject` / `ViewportOptions` 等类型。
- 新增 `<lg-viewport>` Web Component（JSON `objects` + `litegui-*` 事件）与 `<LiteGuiViewport>` Vue 绑定（支持 `v-model:selected`）。
- 3D 场景配色改为 CSS 变量（`--lg-viewport-bg`、`--lg-viewport-selection` 等），并补亮色主题覆盖。
- 补 Viewport 组件、元素、Vue 绑定单测；Blender app 改为使用组件包并删除本地实现。

### VectorCraft 示例

#### Added

- 新增 `apps/vectorcraft`：参考 Illustrator 工作台的矢量设计示例。SVG 渲染 Neon Drive 海报，包含画板/标尺、选择/拖拽/缩放/旋转、钢笔与形状工具、文本框架与外发光、图层面板、属性/对齐/快速操作、浮动外观面板、上下文工具栏、撤销重做以及 SVG/PNG/`.vectorcraft` 导出。
- 新增 Playwright e2e 覆盖（`packages/tests/e2e/vectorcraft.spec.ts`），并接入 `pages:build`、根脚本 `dev:vectorcraft` 与 Playwright dev server。

#### Changed

- VectorCraft 引入打包的 Chakra Petch 显示字体（SIL OFL 1.1）与真实字形轮廓转换（Create Outlines）。
- 修复多选缩放/旋转作用于错误对象、锁定对象仍可编辑、路径与山体 Transform 不同步、太阳条纹遮罩复用等问题。
- 补齐套索、编组、锚点增删/拖动、剪刀/刻刀、平滑、形状工具与竖排文字；新增无选中文档属性面板、命令搜索、历史面板、文档设置与 Offset Path/Simplify。
- 界面切换为中文，右侧面板收窄至 322px，状态栏改为显示当前工具，并按实机截图补齐文档/外观/标尺网格/参考线/对齐/首选项分组。

### CSS class BEM 化

#### Changed

- 组件根 class 统一为 `lg-<block>`，子元素使用 `__`，修饰符使用 `--`；状态统一为 `lg-is-*`。
- 已迁移：Button、Checkbox、Slider、SearchBox、Dragger、Panel、Dialog、Menu、ContextMenu、Tabs、Split、Area、List、ComplexList、Table、Console，以及根布局 `lg-app` / `lg-modal-backdrop`。
- 同步更新 SCSS、组件 DOM、文档示例、单测与 e2e 选择器；旧 class 不再保留。

### Web Components 标签前缀

#### Changed

- 自定义元素标签从 `litegui-*` 统一改为 `lg-*`：`lg-button`、`lg-checkbox`、`lg-panel`、`lg-dialog`、`lg-menu`、`lg-menu-item`。
- 事件名保持 `litegui-*`（`litegui-click` / `litegui-change` / `litegui-close` / `litegui-select`），避免同时改事件 API。

### Vue 绑定

#### Added

- 新增 `@gausszhou/litegui-vue`：Vue 3 绑定，依赖 `@gausszhou/litegui-components`，首批封装 Button / Checkbox / Slider / Panel / Dialog / Menu，并补充 Table / List / Split / SearchBox / Tabs / Dragger / Console，支持 props、`v-model`、slots 与 `app.use()` 插件注册。
- 新增文档页 `docs/vue.md` 与实时示例。

### 目录调整

#### Changed

- 包目录 `packages/litegui` → `packages/components`；npm 包名、子路径导出与公开 API 不变。

### 包名调整

#### Changed

- npm 包名 `@gausszhou/litegui` → `@gausszhou/litegui-components`；子路径导出、`window.LiteGUI` 与公开 API 均不变。

### Web Components 适配

#### Added

- 新增 `@gausszhou/litegui-elements` Web Components 适配层（Shadow DOM 薄封装），首批支持 `lg-button`、`lg-checkbox`、`lg-panel`、`lg-dialog`、`lg-menu`（含声明式 `lg-menu-item`），含 `tokens.css`、ESM/CJS/UMD 产物与 jsdom/Playwright 测试。
- 新增文档页 `docs/web-components.md`，包含实时示例、属性/事件约定与 React 19 / Vue 接入说明。

### monorepo 改造

#### Changed

- 仓库改为 pnpm monorepo：`packages/{core,litegui,tests}` + `apps/{demo,editor}`。
- 包名：`litegui` → `@gausszhou/litegui-components`；新增 `@gausszhou/litegui-core`
  （DOM 工具、事件总线、全局状态、`Widget` 基类、通用工具）。
- `litegui/experimental` 不再单独成包：`Inspector`、`Tree` 回到 `@gausszhou/litegui-components`，
  主入口恢复 `LiteGUI.Inspector` / `LiteGUI.Tree` 与同名命名导出，并新增 `./inspector`、`./tree` 子路径。
- 构建产物从根目录 `lib/` 改为各包的 `dist/`；仓库脚本改用 pnpm（`pnpm build` / `pnpm test` 等）。
- `@gausszhou/litegui-components` 新增组件命名导出（`import LiteGUI, { Table } from "@gausszhou/litegui-components"`）；
  默认导出与 15 个按组件子路径保持不变。
- UMD 产物仍是自包含单文件，`window.LiteGUI` 用法不变；新增 `dist/index.cjs` 供 `require` 使用（外置 core）。
- 主包产物重新包含 `Inspector`、`Tree`：`dist/index.cjs` 约 134 KB（gzip 35.2 KB），
  `dist/index.umd.cjs` 约 139 KB（gzip 36.8 KB）；单包换来“一个包、一种引入方式”。

#### Added

- 文档站：18 个主入口组件各有独立页面，包含可交互的真实渲染 demo 与 `<<<` 同源示例代码；
  演示样式由构建期生成并加 `.lg-demo` 前缀，避免污染文档站。
- `Menu`、`ContextMenu` 新增 `container` 选项，可把浮层挂到指定容器（文档 demo 与嵌入式使用）。
- ESLint flat config、Typedoc 生成的 API 文档。
- `pnpm size` / `pnpm verify-umd` / `pnpm verify-pack` / `pnpm pages:build` 脚本与 `shells/` 手动发布入口。
- CI 增加 lint、coverage、体积、UMD 与 tarball 校验、Chrome/Firefox e2e，并在 master 通过后自动发布 gh-pages。

#### Fixed

- 二级菜单改为与父菜单项顶部对齐、贴着父面板右缘展开；右侧/底部空间不足时自动翻转，
  并清理同层及更深的旧子菜单（此前子菜单始终按主菜单项定位，会跑到菜单栏下方）。

#### Removed

- `@gausszhou/litegui-experimental` 包（`packages/experimental`）：`Inspector`、`Tree` 并入 `@gausszhou/litegui-components`。
- 根 `rollup.config.js`、`vite.config.js`、`package-lock.json`、旧 `lib/` 构建链。
- `src/types/*.d.ts` 中未被引用的遗留类型声明（`LiteGUIInstance` 等）。

## 1.0.1 (2026-11-27)

测试与交互修复版本。

### Fixed

- `Dragger` 键盘/滚轮修改后同步 `value`，`getValue()` 不再返回旧值。
- `Tabs.addTab` 在存在 plus tab 时向正确的 DOM 节点插入。
- `Area.merge()` 正确保留选中区域内容并清理分栏。
- `ContextMenu` 子菜单记录到 `current_submenu`，关闭链路完整。
- `LiteGUI.htmlEncode/htmlDecode` 改用 `textContent/innerHTML`，兼容 jsdom。
- `Console.addMessage` 支持对象消息类型；`removeClass` 的 `class_name` 改为可选。

### Tests

- 单元/集成测试：29 个文件 / 120 个用例。
- 覆盖率：约 72.8%（core 78.8%），并设置 70% 覆盖率门槛。
- Playwright：Chrome + Firefox，10 个交互/移动端用例。

## 1.0.0 (2026-11-27)

首个稳定核心版本。

### Added

- `litegui/experimental` 子路径：`Inspector`、`Tree` 从主入口拆出。
- HTML 安全默认值：`escapeHTML`、Table `allowHTML` 开关、Menu 标签文本化。
- API 稳定性与弃用文档、`deprecate` 一次性告警。
- Playwright 页面测试（Chrome + Firefox）与性能基准、生命周期泄漏检查。

### Changed

- 主 ESM 包体从约 141 KB 降到约 82 KB（Inspector/Tree 移至 experimental）。
- 主入口不再暴露 `LiteGUI.Inspector`、`LiteGUI.Tree`；请改用 `litegui/experimental`。
- ContextMenu 移除 `@ts-nocheck`。

### Known limitations

- 视觉截图基线与 WebKit 矩阵尚未纳入 CI。
- `Inspector`、`Tree` 仍为 experimental，内部保留 `@ts-nocheck`。
- 尚未发布 npm registry；仓库内版本号为 1.0.0。

## 0.2.0 (2026-11-27)

### Added

- 主题系统：`--lg-color-*` CSS 变量、亮/暗主题、`LiteGUI.setTheme/getTheme`、`init({ theme })`。
- 基础可访问性：Checkbox/Tabs/List/Slider/Dialog/Menu/SearchBox/Table 的 role、aria 属性与键盘操作。
- 按组件导出：`litegui/button`、`litegui/table` 等 13 个子路径，`lib/entries` 与对应 `.d.ts`。
- VitePress 文档站与 GitHub Pages 部署工作流，新增首页、组件页。

### Changed

- 样式入口加入 `theme.scss` 与遗漏的 `list.scss`。
- 文档站脚本：`npm run docs:dev` / `docs:build` / `docs:preview`。
- CI 增加 `npm run docs:build`。

### Known limitations

- 未做 Playwright 视觉回归与完整浏览器矩阵。
- `Inspector`、`Tree`、`ContextMenu` 仍为 experimental。

## 0.1.0 (2026-11-27)

首个可构建、可测试、可安装的基线版本。

### Added

- `src/core/`：`dom`、`events`、`state` 三个核心模块，统一尺寸、事件与全局状态。
- Vitest + jsdom 测试体系，覆盖核心组件与 demo/editor 冒烟。
- GitHub Actions CI、MIT LICENSE、Getting Started 与示例文档。
- `npm run typecheck` / `npm test` / `npm run build` 脚本。
- 库构建产物：`lib/litegui.esm.js`、`lib/litegui.umd.cjs`、`lib/litegui.css`、`lib/types`。

### Changed

- `EventMitter` 从全局单例改为实例级事件总线。
- `LiteGUI.bind/trigger/unbind/sizeToCSS/createElement/createListItem/draggable` 改为委托 `core`。
- `Panel`、`Slider`、`List`、`Menu`、`Area`、`Split`、`Console`、`ComplexList` 完成验收修复。
- `Editor` 与 `Demo` 改为直接引用源码样式，不再依赖预先构建的 `lib`。

### Fixed

- Dialog 的挂载、关闭按钮、footer 按钮、`INSTANCE_LIST` 与模态背景。
- Button 的 `click` 事件、Checkbox/Dragger 的初始化。
- Table 的字符串列映射与行更新。
- Tabs 的选中、内容挂载与索引。
- Menu 子项回调、父级误挂 data。
- Area 数值尺寸、Split 方向、Console 多参数日志。
- ComplexList 标题渲染。

### Known limitations

- `Inspector`、`Tree`、`ContextMenu` 仍使用临时 `@ts-nocheck`，标记为 experimental。
- 统一组件生命周期、焦点管理、主题与可访问性在 Phase 2 完成。
- 尚未发布到 npm；版本号已在仓库内更新为 0.1.0。
