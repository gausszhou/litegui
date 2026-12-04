# LiteGUI

> 无框架、原生 DOM + TypeScript 的桌面风格 Web UI 组件库。

LiteGUI 面向编辑器、调试器、工具台这类需要菜单、面板、分栏、对话框、属性检查器、树和表格的 Web 应用。项目从 [jagenjo/litegui.js](https://github.com/jagenjo/litegui.js)（MIT）重构而来，并拆分为「core + 组件库 + 示例应用 + 文档站」的 pnpm monorepo。

- 在线 VSCode：https://gausszhou.github.io/litegui/vscode/
- 在线 VectorCraft：https://gausszhou.github.io/litegui/vectorcraft/
- 在线 LightCraft：https://gausszhou.github.io/litegui/lightcraft/
- 在线 GridCraft：https://gausszhou.github.io/litegui/gridcraft/
- WordCraft Demo：https://gausszhou.github.io/litegui/wordcraft/
- 在线 PdfCraft：https://gausszhou.github.io/litegui/pdfcraft/
- 在线 DeckCraft：https://gausszhou.github.io/litegui/deckcraft/
- 在线 MaterialCraft：https://gausszhou.github.io/litegui/materialcraft/
- 在线 TextureCraft：https://gausszhou.github.io/litegui/texturecraft/
- 在线 FigCraft：https://gausszhou.github.io/litegui/figcraft/
- 在线 DesignCraft：https://gausszhou.github.io/litegui/designcraft/
- 在线 AniCraft：https://gausszhou.github.io/litegui/anicraft/
- 文档：https://gausszhou.github.io/litegui/docs/
- 路线图：[ROADMAP.md](./ROADMAP.md)

当前版本 **1.1.0**（通用 UI 原语 P0/P1 与 18 个示例应用迁移完成，尚未发布到 npm registry）。

## 特性

- **零框架依赖**：直接操作 DOM，可嵌入 React、Vue、Canvas/WebGL 编辑器或纯 HTML 页面。
- **桌面式布局**：`Area` / `Panel` / `Split` / `Tabs` / `Dialog` / `Menu` 组合出工具台界面。
- **稳定的核心 + 标注的 experimental**：核心组件承诺 API 兼容；`Inspector`、`Tree`、`ContextMenu`、`Dragger`、`LineEditor`、`ComplexList` 同在 `@gausszhou/litegui-components` 内，但 API 标记为 experimental。
- **可测试**：Vitest + jsdom 456 个用例，Playwright 覆盖 Chrome。
- **可交互文档**：36 个主入口组件各有独立页面，真实渲染 demo 与同源示例代码并存。
- **可定制**：CSS 变量主题、亮/暗模式、按组件 ESM 子路径入口。
- **可组合**：`Container` 把主题 token 与排版基线限制在容器内，同一页面可并存深/浅色应用；
  浮层用 `activate()` 显式挂进容器，不碰全局状态。
- **monorepo**：pnpm workspace，按拓扑序构建；`publishConfig` 自动切换 `src` / `dist` 入口。

## 仓库结构

| 路径                  | 说明                                                                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `packages/core`       | `@gausszhou/litegui-core`：DOM 工具、事件总线、全局状态、`Widget` 基类、通用工具                                                  |
| `packages/components` | `@gausszhou/litegui-components`：全部组件（含 `Inspector`、`Tree`）、`LiteGUI` 命名空间、44 个按组件入口、全局样式                 |
| `packages/elements`   | `@gausszhou/litegui-elements`：Web Components 适配层（Custom Elements + Shadow DOM），当前覆盖 Button / Checkbox / Panel / Dialog |
| `packages/tests`      | 私有：Vitest + jsdom、Playwright、Table 基准                                                                                      |
| `apps/vscode`         | VS Code 风格代码编辑器（Monaco）                                                                                                  |
| `apps/blender`        | Blender 风格工作台：视口、Outliner、属性、时间线                                                                                  |
| `apps/photocraft`     | 图像编辑器：工具栏、画布、曲线与图层                                                                                              |
| `apps/gridcraft`      | GridCraft 风格电子表格：功能区、公式栏、图表、数据透视表                                                                          |
| `apps/vectorcraft`    | Illustrator 风格矢量设计工作台：画板、标尺、图层、属性、外发光、SVG/PNG 导出                                                      |
| `apps/lightcraft`     | 照片图库 + 非破坏性显影：直方图、曲线、8 色带混合器、颜色分级、遮罩、评分与 JPEG/PNG 导出                                          |
| `apps/filmcraft`      | 非线性视频剪辑器：源/节目监视器、时间线、调色示波器与导出                                                                         |
| `apps/wordcraft`      | WordCraft 风格文字处理工作台：功能区、样式、修订、批注、引用与邮件合并                                                            |
| `apps/pdfcraft`       | PdfCraft 风格 PDF 工作台：阅读、搜索、页面整理、批注、表单与真实 PDF 导出                                                         |
| `apps/deckcraft`      | DeckCraft 风格幻灯片演示编辑器：Ribbon、11 种版式、8 套主题、37 种形状、图表/表格、切换与动画、放映与演讲者视图、PNG/大纲导出   |
| `apps/soundcraft`     | 数字音频工作站：多轨编辑、调音台、MIDI 编辑器、自动化、环绕声像器与实时合成试听                                                  |
| `apps/materialcraft`  | 节点式程序化材质编辑器：噪声/图案/滤镜节点、实时 2D + 3D 预览、PBR 贴图导出                                                       |
| `apps/texturecraft`   | 3D 纹理绘制工作台：WebGL2 视口、跨 UV 缝绘制、图层堆栈、网格贴图烘焙、路径追踪预览与 PNG 导出                                      |
| `apps/figcraft`       | 界面设计与原型：画板、自动布局、组件与变体、变量、原型连线、开发模式与 SVG/PNG 导出                                               |
| `apps/designcraft`    | 页面排版与出版：跨页/主页、串接文本、样式与色板、文本绕排、Knuth–Plass 段落合成、可选文字 PDF 导出                                  |
| `apps/anicraft`       | 2D 矢量动画工作台：舞台工具、时间轴与关键帧、经典/形状补间与缓动曲线、符号库、洋葱皮与 PNG/SVG 导出                              |
| `apps/effectcraft`    | 动态图形与视觉特效：合成、关键帧曲线、表达式、3D 相机、特效库与渲染队列                                                           |
| `docs`                | VitePress 文档站；`docs:api` 由 Typedoc 生成 API 参考                                                                             |
| `scripts`             | 体积报告、UMD / tarball 校验、Pages 构建                                                                                          |
| `shells`              | `build.sh`、`gh-pages.sh` 手动发布脚本                                                                                            |
| `.github/workflows`   | CI：lint → typecheck → test → build → size → verify → e2e → docs，master 通过后发布 gh-pages                                      |

## 快速开始

```bash
pnpm install

pnpm dev          # 最小示例 http://127.0.0.1:5173/
pnpm dev:vectorcraft # 矢量设计工作台 http://127.0.0.1:5179/
pnpm dev:lightcraft  # 照片图库与显影 http://127.0.0.1:5181/
pnpm dev:gridcraft   # 电子表格工作台 http://127.0.0.1:5184/
pnpm dev:pdfcraft    # PDF 工作台 http://127.0.0.1:5182/
pnpm dev:deckcraft   # 幻灯片演示编辑器 http://127.0.0.1:5193/
pnpm dev:soundcraft  # 数字音频工作站 http://127.0.0.1:5186/
pnpm dev:materialcraft # 节点材质编辑器 http://127.0.0.1:5192/
pnpm dev:texturecraft # 3D 纹理绘制 http://127.0.0.1:5185/
pnpm dev:figcraft    # 界面设计与原型 http://127.0.0.1:5194/
pnpm dev:designcraft # 页面排版与出版 http://127.0.0.1:5191/

pnpm build        # 按拓扑序构建 packages/* 与 apps/*
pnpm test         # Vitest + jsdom
pnpm test:e2e     # Playwright（Chrome）
```

## 使用

```ts
import LiteGUI from "@gausszhou/litegui-components";
import "@gausszhou/litegui-components/style.css";

LiteGUI.init({ container: "#app", menubar: true });

const area = new LiteGUI.Area({ id: "main", height: "100%" });
LiteGUI.add(area);
area.split("horizontal", [240, null], true);
```

也支持命名导出与按组件子路径：

```ts
import LiteGUI, { Table } from "@gausszhou/litegui-components";
import { Button } from "@gausszhou/litegui-components/button";
import { Inspector, Tree } from "@gausszhou/litegui-components";
```

> 仓库内各包的 `main` / `types` 指向 `src`，方便 workspace 调试源码；`pnpm pack` /
> `pnpm publish` 时由 `publishConfig` 切换到 `dist`。

## 包与产物

| 包                              | ESM                                   | CJS              | UMD（`<script>`）              | 样式             |
| ------------------------------- | ------------------------------------- | ---------------- | ------------------------------ | ---------------- |
| `@gausszhou/litegui-core`       | `dist/index.js`                       | 复用 UMD         | `dist/index.umd.cjs`           | 无               |
| `@gausszhou/litegui-components` | `dist/index.js` + `dist/entries/*.js` | `dist/index.cjs` | `dist/index.umd.cjs`（自包含） | `dist/style.css` |

ESM 与 CJS 构建都把 `@gausszhou/litegui-core` 外置，保证同一页面/进程内只有一份 core 实例；
UMD 产物自包含，`<script src=".../index.umd.cjs">` 后 `window.LiteGUI` 即可使用。

## 质量检查

```bash
pnpm lint            # ESLint flat config
pnpm typecheck       # 各包 tsc --noEmit
pnpm test:coverage   # 覆盖率门槛：70% / branches 65%
pnpm size            # 各产物体积（raw / gzip）
pnpm verify-umd      # VM 中加载 UMD，校验全局 API
pnpm verify-pack     # 逐个 pack，校验 tarball 入口与类型
pnpm docs:build      # Typedoc API + VitePress 文档站
```

## 文档站与部署

```bash
pnpm docs:dev     # 本地文档站
pnpm docs:build   # 输出 dist/docs
pnpm pages:build  # 示例应用 + docs + 站点入口页，输出到 dist/
```

`master` 上的 push 在 CI 全部检查通过后，`deploy` job 会执行 `pnpm pages:build`
并强制推送到 `gh-pages` 分支；`shells/gh-pages.sh` 是等价的本地手动发布入口。
文档 base 默认 `/litegui/docs/`，可用 `DOCS_BASE` 覆盖。

## 许可证

[MIT](./LICENSE)，保留上游 Javi Agenjo 的版权声明。
