---
title: Table
description: 数据表格
---

# Table

二维数据表格：列配置、滚动、原地更新。单元格默认按纯文本渲染（`textContent`），只有显式开启 `allowHTML` 才解析 HTML。

## 基础用法

`columns` 决定表头与字段映射，`rows` 是初始数据；`scrollable` + `height` 让表体在自己的容器里滚动。

<ComponentDemo name="table/basic" title="基础表格" height="290px" />

## 列配置

字符串列按「列名小写」映射字段，`{ name, field, width, className }` 可以自定义字段名、列宽与单元格 class；宽度默认均分，最后一列自动占满剩余宽度。

<ComponentDemo name="table/columns" title="字符串列与对象列" height="170px" />

## 原地更新

`addRow` / `updateRow` / `updateCell` 只改对应节点；`setRows(rows, true)` 在行数不变时复用 `<tr>`，适合高频刷新。

<ComponentDemo name="table/update" title="增行与更新单元格" height="200px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `columns` | `TableColumn[]` | `[]` | 列定义：`string` / `number` / `{ name, field, width, className }` |
| `rows` | `any[]` | `[]` | 初始数据，按 `field` 取值 |
| `height` | `number \| string` | — | 表格高度；数字按 px，负数表示 `calc(100% - n px)` |
| `scrollable` | `boolean` | `false` | 内容超出时滚动（根元素 `overflow: auto`） |
| `allowHTML` | `boolean` | `false` | 允许单元格解析 HTML；默认纯文本 |

> 传给 `columns` 的字段名会统一转小写再取数据，所以 `field: "Name"` 与 `field: "name"` 等价。

### Events

Table 继承 `EventMitter`，但当前版本不派发任何事件；数据变化由调用方自己维护。

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLTableElement` | 根元素（`table.lg-table`） |
| `header` | `HTMLTableRowElement` | 表头 `<tr>` |
| `data` | `any[]` | 当前数据源（与 `rows` 元素对应） |
| `rows` | `HTMLTableRowElement[]` | 数据行节点 |
| `columns` | `TableColumnOption[]` | 归一化后的列定义（含计算出的 `width`） |
| `column_fields` | `string[]` | 归一化后的字段名（小写） |
| `setColumns(columns)` | `(columns: TableColumn[]) => void` | 重设列并重建表格 |
| `setRows(rows, reuse?)` | `(rows: any[], reuse?: boolean) => void` | 重设数据；`reuse` 为真且行数不变时复用行节点 |
| `addRow(row, skipAdd?)` | `(row: any, skipAdd?: boolean) => HTMLTableRowElement` | 追加一行；`skipAdd` 为真时不写入 `data` |
| `updateRow(index, row)` | `(index: number, row: any) => HTMLTableRowElement \| null` | 更新整行并写回 `data` |
| `updateCell(rowIndex, cellIndex, data)` | `(rowIndex: number, cellIndex: number, data: string) => HTMLElement \| null` | 只更新指定单元格（不改 `data`） |
| `updateContent(reuse?)` | `(reuse?: boolean) => boolean` | 按 `data` 重绘全表 |

### 可访问性

表头 `<th>` 带 `scope="col"`，行结构是标准的 `table > tr > th/td`（样式上用 `display: block` 布局）。

### 样式钩子

`table.lg-table`、`th`、`td`，行上的 `:nth-child(even)` 斑马纹；单元格可加 `column.className`。

> 安全：`allowHTML: false`（默认）下所有单元格走 `textContent`。只有在内容可信时才开 `allowHTML`；用户输入请先 `LiteGUI.escapeHTML()`。
