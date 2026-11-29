# 示例

在线示例：

- [LiteGUI VS Code](https://gausszhou.github.io/litegui/vscode/)
- [Blender Workbench](https://gausszhou.github.io/litegui/blender/)
- [Photocraft](https://gausszhou.github.io/litegui/photocraft/)
- [VectorCraft](https://gausszhou.github.io/litegui/vectorcraft/)：Illustrator 风格矢量设计工作台
- [LightCraft](https://gausszhou.github.io/litegui/lightcraft/)：照片图库与非破坏性显影工作台（参考 [ArtCraft LightCraft](https://getartcraft.com/apps/lightcraft)）
- [FilmCraft](https://gausszhou.github.io/litegui/filmcraft/)：非线性视频剪辑工作台
- [CADCraft](https://gausszhou.github.io/litegui/cadcraft/)：仿 CAD 制图工作台（参考 [ArtCraft CADCraft](https://getartcraft.com/apps/cadcraft)）
- [GridCraft](https://gausszhou.github.io/litegui/gridcraft/)：Excel 风格电子表格工作台（参考 [ArtCraft GridCraft](https://getartcraft.com/apps/gridcraft)）
- [WordCraft](https://gausszhou.github.io/litegui/wordcraft/)：Word 风格文字处理工作台（参考 [ArtCraft WordCraft](https://getartcraft.com/apps/wordcraft)）
- [PdfCraft](https://gausszhou.github.io/litegui/pdfcraft/)：PDF 工作台，阅读、整理、批注与导出（参考 [ArtCraft PdfCraft](https://getartcraft.com/apps/pdfcraft)）
- [DeckCraft](https://gausszhou.github.io/litegui/deckcraft/)：幻灯片演示编辑器（参考 [ArtCraft DeckCraft](https://getartcraft.com/apps/deckcraft)）
- [SoundCraft](https://gausszhou.github.io/litegui/soundcraft/)：数字音频工作站，含多轨编辑、调音台、MIDI 编辑器、自动化与实时合成试听（参考 [ArtCraft SoundCraft](https://getartcraft.com/apps/soundcraft)）
- [MaterialCraft](https://gausszhou.github.io/litegui/materialcraft/)：节点式程序化材质编辑器（参考 [ArtCraft MaterialCraft](https://getartcraft.com/apps/materialcraft)）
- [TextureCraft](https://gausszhou.github.io/litegui/texturecraft/)：3D 纹理绘制工作台（参考 [ArtCraft TextureCraft](https://getartcraft.com/apps/texturecraft)）
- [FigCraft](https://gausszhou.github.io/litegui/figcraft/)：界面设计与原型工作台（参考 [ArtCraft FigCraft](https://getartcraft.com/apps/figcraft)）
- [DesignCraft](https://gausszhou.github.io/litegui/designcraft/)：页面排版与出版工作台（参考 [ArtCraft DesignCraft](https://getartcraft.com/apps/designcraft)）
- [AniCraft](https://gausszhou.github.io/litegui/anicraft/)：2D 矢量动画工作台（参考 [ArtCraft AniCraft](https://getartcraft.com/apps/anicraft)）
- [EffectCraft](https://gausszhou.github.io/litegui/effectcraft/)：动态图形与视觉特效合成器（参考 [ArtCraft EffectCraft](https://getartcraft.com/apps/effectcraft)）

## 1. 工具台布局

```ts
LiteGUI.init({ container: "#app", menubar: true });

const area = new LiteGUI.Area({ id: "workbench", height: "100%" });
LiteGUI.add(area);
area.split("horizontal", [null, 320], true);

const left = area.getSection(0);
left.split("vertical", [null, 160], true);

new LiteGUI.Panel({ title: "Viewport", content: "<canvas></canvas>" });
new LiteGUI.Panel({ title: "Console" });
```

## 2. 属性面板

```ts
import { Inspector } from "@gausszhou/litegui-components";

const inspector = new Inspector();
inspector.addString("name", "Untitled");
inspector.addNumber("width", 100, { min: 0 });
inspector.addSlider("opacity", 0.5, { min: 0, max: 1 });
panel.add(inspector);
```

> `Inspector` 与 `Tree` 直接来自主包 `@gausszhou/litegui-components`，API 仍为 experimental。

## 3. 数据表格

```ts
const table = new LiteGUI.Table({
  columns: ["Name", "Age", "Address"],
  rows: [
    { name: "Alice", age: 30, address: "X" },
    { name: "Bob", age: 42, address: "Y" }
  ],
  scrollable: true
});
dialog.add(table);
```

## 4. 标签页

```ts
const tabs = new LiteGUI.Tabs();
tabs.addTab("info", { title: "Info", content: "Details" });
tabs.addTab("tree", { title: "Tree", content: "Tree content" });
tabs.appendTo(panel.content);
tabs.selectTab("tree");
```

## 5. 右键菜单

```ts
const menu = new LiteGUI.ContextMenu(
  [
    { title: "Rename", callback: () => console.log("rename") },
    { title: "Delete", callback: () => console.log("delete") }
  ],
  { event: new MouseEvent("contextmenu", { clientX: 100, clientY: 100 }) }
);
document.body.appendChild(menu.root);
```

> `ContextMenu` 目前标记为 experimental。
