---
title: 实验性组件
description: Inspector
---

# 实验性组件

`Inspector` 和其余组件一样位于 `@gausszhou/litegui-components`，从主入口或按组件子路径引入：

```ts
import { Inspector } from "@gausszhou/litegui-components";
// 也可以按组件子路径引入
// import { Inspector } from "@gausszhou/litegui-components/inspector";
import "@gausszhou/litegui-components/style.css";

const inspector = new Inspector();
inspector.addString("name", "Untitled");
inspector.addNumber("width", 100, { min: 0 });
```

`LiteGUI.Inspector` 静态成员同样可用，与 0.2 的写法一致：

```ts
const inspector = new LiteGUI.Inspector();
```

## 稳定性

`Inspector` 内部仍保留 `@ts-nocheck`，API 可能在次版本调整；不建议在 1.x 的稳定接口中依赖它。
它也不参与覆盖率统计，文档站暂不为它单独建页。

`ContextMenu`、`Dragger`、`LineEditor`、`ComplexList` 同样标记为 experimental。

> `Tree` 已在 1.2 转为稳定组件：去掉 `@ts-nocheck`、纳入覆盖率与单元测试，并有[独立文档页](/components/tree)。
