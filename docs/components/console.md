---
title: Console
description: 控制台输出
---

# Console

调试面板：日志区 + 命令输入框 + 历史。回车把命令回显成一条日志，并交给 `onProcessCommand`；`↑` / `↓` 翻历史，`Tab` 走自定义补全。

## 基础用法

`new Console({ prompt })` 创建后把 `root` 挂进一个有高度的容器（内部按 `height: 100%` 布局）；`addMessage()` 追加日志。

<ComponentDemo name="console/basic" title="日志与命令输入" height="330px" />

## 命令与补全

`onProcessCommand(command)` 在回车后收到命令；`onAutocomplete(value)` 返回补全后的输入值，用来接 `Tab`。

<ComponentDemo name="console/commands" title="onProcessCommand 与 Tab 补全" height="300px" />

## 日志级别与原地更新

`log` / `warn` / `error` 分别写入对应级别；`addMessage()` 返回 `{ update(v) }` 句柄，可以原地刷新同一条日志（进度条场景）。

<ComponentDemo name="console/levels" title="级别与 update 句柄" height="290px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `prompt` | `string` | `"]"` | 命令回显前缀，回车时拼成 `<prompt><命令>` 写进日志 |

> Console 没有其它选项；`options` 对象会原样保存在实例上。

### 回调

回调在实例上赋值，不是事件（Console 继承 `EventMitter`，但当前版本不派发事件）。

| 回调 | 载荷 | 说明 |
| --- | --- | --- |
| `onProcessCommand` | `(command: string) => void` | 回车后收到 trim 过的命令（命令已先回显进日志） |
| `onAutocomplete` | `(value: string) => string` | `Tab` 时调用，返回值写回输入框 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLDivElement` | 根元素（`.lg-console`，高度 100%） |
| `$log` | `HTMLDivElement` | 日志区（`.lg-console__log`） |
| `$footer` | `HTMLDivElement` | 输入区（`.lg-console__footer`） |
| `$input` | `HTMLInputElement` | 命令输入框 |
| `history` | `string[]` | 最近 10 条命令 |
| `addMessage(text, className?, asText?)` | `(text, className?: string, asText?: boolean) => { update(v: string): void }` | 追加一条日志；`text` 为数组时逐条写入，为对象时 `JSON.stringify`；`asText` 为真走 `innerText`，否则 `innerHTML` |
| `log(...args)` | `(...args: unknown[]) => { update }` | `addMessage(args.join(","), "msglog")` 的简写 |
| `warn(...args)` | 同上 | 警告级别（`msgwarn`） |
| `error(...args)` | 同上 | 错误级别（`msgerror`） |
| `clear()` | `() => void` | 清空日志区 |

### 键盘

| 按键 | 行为 |
| --- | --- |
| `Enter` | 回显并执行当前命令，清空输入框并写入历史 |
| `ArrowUp` / `ArrowDown` | 在最近 10 条历史间翻阅 |
| `Tab` | 调用 `onAutocomplete` 补全（未设置时无行为） |

### 样式钩子

`.lg-console`、`.lg-console__log`、`.lg-console__footer`、`.lg-console__message`。

日志级别通过 class 后缀切换：传 `"msglog"` / `"msgwarn"` / `"msgerror"` 会得到 `lg-console__message--log` / `--warn` / `--error`；
传其它名字（如 `"good"`、`"me"`）得到 `lg-console__message--good` / `--me`；以 `lg-` 开头时按原样作为 class。

> 日志内容走 `innerHTML`（除非 `asText: true`），`addMessage` 的字符串请自行确保可信。
