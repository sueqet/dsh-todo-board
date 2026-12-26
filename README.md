# dsh-todo-board

**给 DeepSeek Harness（DSH）的跨会话任务队列与验收板：一次只派一件事，AI 干完自动续跑下一件。**

**A cross-session TODO queue and review board for DeepSeek Harness: hand the agent one task at a time, let it pick up the next one automatically, and close items only after your own verification.**

[![version](https://img.shields.io/badge/version-1.0.2-2f6bff)](package.json)
[![dsh](https://img.shields.io/badge/DSH-%3E%3D0.1.7--rc.2%20%7C%200.2.2%20Native-5b78ff)](package.json)
[![node](https://img.shields.io/badge/node-%3E%3D22.19.0-3fb950)](package.json)
[![topic: dsh-plugin](https://img.shields.io/badge/topic-dsh--plugin-4f6ef7)](https://github.com/topics/dsh-plugin)
[![license: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

![dsh-todo-board v1.0.0 overview](assets/screenshot-1.png)

---

## 为什么做这个插件 / Why

直接把一长串需求塞进同一个对话，AI 往往顾此失彼；而一步一盯、手工粘贴下一条任务，又浪费人的注意力。

**`dsh-todo-board`** 在 DSH 中维护一块跨会话持久化的任务队列（`${DSH_HOME}/todo-board/board.json`）：

- **顺序即执行顺序**：按会话归属与工作目录组织，支持父子容器嵌套与三区拖拽编排。
- **单步派发，自动接续**：每条待办独立选择「提醒 / 自动续跑 / 自动新会话」，回合结束自动接走下一条。
- **双勾选严格验收**：AI 干完只打**左勾（方形）**并在行内亮出醒目的 **「✓ 验收」**；只有你打上**右勾（圆形）**才真正归档了结。
- **安全边界清晰**：AI 改写板子一律经过 DSH 原生审批门（`tools/pre-execute`），全部三条 HTTP/SSE 路由均由浏览器会话凭据与信任围栏保护。

---

## 核心能力一览 / Highlights

| 能力 | 一句话说明 |
| --- | --- |
| [**四形态与原生右侧栏**](#四形态与-dsh-022-原生集成--form-factors--dsh-022) | 浮窗 / 一行停靠条 / 38×38 角落圆点隐藏 / DSH 0.2.2 原生右侧栏停靠，`Alt+Shift+T` 随时呼出 |
| [**原生主题与正交密度**](#主题与密度--themes--density) | 默认跟随 DSH 深浅主题（`@layer` 四层级联高对比度），另提供清爽蓝白皮肤与标准/紧凑密度 |
| [**跨会话自动接续与队列总控**](#执行模式与队列控制--run-modes--queue-controls) | 一键启动队列、全局暂停/恢复自动接续、一键验收全部、自动新会话无损追加交接摘要 |
| [**实时推送与删除撤销**](#实时同步状态自愈与零孤儿保护--realtime-recovery--safety) | SSE `/dsh-todo-board/events` 实时同步 + 乐观更新；删父项自动提升子项不丢行，120 秒一键撤销 |
| [**紧凑输入、快捷定时与贴图**](#快捷输入图片附件与定时执行--composer-images--schedule) | 单行快速输入、`Ctrl+V` 贴图（新建与已有行备注均支持，最多 4 张）、+15m/+1h/明早 09:00 快捷定时 |
| [**搜索、筛选与无障碍编排**](#双勾选验收与列表编排--review-search--ordering) | 关键词搜索 + 状态筛选芯片 + 三区拖拽指示 + 行尾溢出菜单全套键盘/触屏操作 |
| [**设置中心与按需脱敏日志**](#设置中心与开发者日志--settings--developer-log) | 6 项工作流参数持久化跨端同步；日志平时零载荷，落盘与导出全路径凭证脱敏 |
| [**长任务先规划与模型工具**](#长任务先规划--plan-a-long-task-first) | `/todo <目标>` 一键规划、`todo-board-planning` Skill、10 个受控模型工具动作（含 `remove` / `parentId`） |

---

## 安装与版本要求 / Install & Compatibility

```sh
# Web Profile 从 npm 安装 / Install from npm (Web)
dsh plugin --profile web add dsh-todo-board

# Desktop Profile 安装 / Install for Desktop
dsh plugin --profile desktop add dsh-todo-board

# 或从本地目录 / Git 仓库安装
dsh plugin --profile web add <git-url-or-local-path>
```

安装完成后**重启对应 Profile**（重新执行 `dsh web` 或重启 DSH 桌面端）即可生效。

卸载 / Uninstall：`dsh plugin --profile web remove dsh-todo-board`

### DSH 兼容矩阵

本插件已在 **DSH `0.2.2-rc.5`（Cordis 4.1.0）** 与 **`0.2.1-rc.2`** 真实运行时上全量验证：

| DSH 版本 | 推荐版本 | 特性支持 |
| --- | --- | --- |
| **0.3.0-rc.4 / rc.5** | **`dsh-todo-board@1.0.2`** | Cordis 4.2.1：看板读写及自动新会话服务查找回归通过（完整 UI 尚未复测） |
| **0.2.2.x**（含 `0.2.2-rc.5`） | **`dsh-todo-board@1.0.2`** | 完整能力 + 原生右侧栏 DockKit 停靠 + 点击会话跳转 + `Alt+Shift+T` 快捷键 |
| `0.1.7-rc.2` ~ `0.2.1` | **`dsh-todo-board@1.0.0`** | 全部核心能力，0.2.2 专属服务通过 `ctx.inject` 可选挂载，自动平滑运行在浮窗模式 |
| `≤ 0.1.6` | `dsh-todo-board@0.6.1` | 最后一版会话格式 v3 兼容版本 |

> **安装期版本门**：`package.json` 通过 `peerDependencies` 声明 `"@deepseek-ai/dsh": ">=0.1.7-rc.2"`（由 npm 解析器在安装时校验，支持预发布通道且刻意不设版本上界，避免误拦 nightly/rc 版本）。

---

## 三步快速上手 / Quick Start

1. **写下任务**：在顶部紧凑输入框键入待办并按 `Enter` 添加（点右侧选项按钮可展开模式、快捷定时、目录与初始备注；直接 `Ctrl+V` 即可粘贴截图），或在对话中发送 `/todo <你的目标>` 让 AI 一次拆出整份计划。
2. **启动队列**：点击队列条上的 **▶ 启动队列**（或直接让 AI 开工）。每当 AI 完成一条，它会自动调用 `todo_board action=done` 打上左勾，并按你设定的模式自动续跑或新开会话接走下一条。
3. **验收归档**：AI 完成的条目会高亮显示 **✓ 验收** 按钮（也可点队列条一键验收全部）；验收后移入下方「已完成」区，随时可一键「清理已验收」，误删可在 **120 秒内**点底部撤销条一键还原。

---

## 四形态与 DSH 0.2.2 原生集成 / Form Factors & DSH 0.2.2

![Four form factors and DSH 0.2.2 right sidebar](assets/screenshot-3.png)

同一份板子状态支持四种显示形态，**按浏览器独立记忆在 `localStorage`**，互不干扰：

1. **展开浮窗（`open`）**：拖标题栏移动、拖右下角缩放、双击标题栏还原；桌面端几何持久化到 `board.json`（换端口、重启不丢），窄屏（`< 768px`）自动收敛视野内且不污染桌面端位置。
2. **一行停靠条（`parked`）**：点击标题栏 `–` 收成单行摘要条，实时展示未完成数、下一条待办与待验收数；可拖动，点击即展开。
3. **角落悬浮小圆点（`hidden` · Issue #5）**：点击隐藏按钮收成 **38×38 px** 圆形角标，专为移动端 / 窄屏与专注模式打造；支持拖拽停靠任意角落并带未完成数量角标。
4. **DSH 0.2.2 原生右侧栏停靠（`sidebar`）**：点击标题栏右侧栏图标一键嵌入原生 DockKit 右侧栏（`TODO 板` 页签），停靠时自动隐藏浮窗杜绝重复实例；随时一键切回浮窗。

此外，在 DSH 0.2.2+ 还提供：
- **全局快捷键 `Alt+Shift+T`**（通过 `shortcuts` 服务注册）：随时呼出或隐藏面板。
- **点击会话徽章跳转**（通过 `uiWorkspace.openSession` 桥接）：点击行上的 `会话 xxxxxx` 芯片直接切到对应目标会话。

---

## 主题与密度 / Themes & Density

![Native light/dark themes and compact density](assets/screenshot-2.png)

客户端样式采用四层 CSS Cascade Layers（`@layer dshtb.base, dshtb.theme, dshtb.components, dshtb.states;`）与 `color-mix(in oklab, ...)`，外观与密度完全解耦：

| 维度 | 选项 | 说明 |
| --- | --- | --- |
| **界面风格** | **随主题（`theme`，默认）** / **清爽蓝白（`light`）** | 原生绑定 DSH `--dsw-alias-*` 令牌，浅色/深色主题下复选框、状态徽章与文字均保持高对比度（彻底修复 Issue #4），并支持系统高对比度（`forced-colors`） |
| **列表密度** | **标准（`comfortable`）** / **紧凑（`compact`）** | 与皮肤正交自由组合；从 `0.13.x` 升级的旧偏好（`ticket`/`plain`/`dense`）会自动平滑迁移 |

---

## 执行模式与队列控制 / Run Modes & Queue Controls

每条待办独立选择一档执行模式（列表行内点击模式徽章即可循环切换）：

| 模式 | 行为 | 适用场景 |
| --- | --- | --- |
| **提醒 (`remind`)** | 不自动派发；到点仅弹桌面通知，在队列中充当自然断点 | 人工确认节点、备忘、需手动点 ▶ 的任务 |
| **自动续跑 (`resume`)** | 当前会话回合结束时，自动注入同一会话继续执行 | 共享上下文的连续开发/重构步骤 |
| **自动新会话 (`newSession`)** | 回合结束时新开同目录会话执行，并自动复用绑定会话 | 独立子任务、测试/排查、需要干净上下文的步骤 |

- **队列控制条**：提供 **▶ 启动队列**（一键派发当前范围首条未派发待办）、**接续中 / 已暂停**（实时切换全局 `settings.autoContinue`，暂停时自动续跑与定时自动派发全部暂缓，`remind` 提醒不受影响）与 **✓ 全部验收**。
- **非破坏性交接摘要**：`newSession` 派发前若开启 `settings.handoffSummary`，插件会自动总结源会话上下文并以幂等标记（`<!-- dsh-todo-board:handoff -->`）**追加**到备注末尾，绝不覆盖你自己写的备注。

---

## 实时同步、状态自愈与零孤儿保护 / Realtime, Recovery & Safety

- **SSE 实时推送 + 单往返快照**：浏览器通过 `GET /dsh-todo-board/events`（含 25s 心跳）接收宿主机变更推送，页脚绿点指示实时连接状态；所有 `POST /dsh-todo-board/api` 写操作在响应中直接带回最新完整快照，配合前端乐观更新实现零延迟反馈；后台兜底轮询降频至 15s 且页面隐藏时自动暂停。
- **实时推导的任务状态**：状态绝不落盘，由宿主机根据实时活跃会话推导，每行有且仅有一个清晰状态标签：`未派发`、`已派发`、`进行中`、`待验收`，以及细化到具体原因的异常态（`会话丢失`、`图片被拒`、`建会话失败`、`预设失败`、`服务不可用`）。
- **卡住自动退避重试**：派发失败绝不错误标成「已派发」，而是记录 `lostAt` 并按 1m → 2m → … → 30m 退避重试，且不阻塞后续条目；调整模式、目录或重绑会话立即清零重排。
- **父子容器与零孤儿保护（Issue #3）**：支持把待办拖入另一条待办下形成父子执行链；删除父容器（或批量清理已验收）时，所有子项自动平滑提升至最近存活父级或顶层，绝不变成不可见孤儿；加载旧版 `board.json` 时自动自愈断链，同时支持 **120 秒内存撤销栈**完整还原被删条目与子项原归属。

---

## 快捷输入、图片附件与定时执行 / Composer, Images & Schedule

- **紧凑快速输入器**：默认折叠为约 51px 单行输入框（最大化列表可视面积），`Enter` 直接提交、`Shift+Enter` 换行；点击右侧调参图标展开选项抽屉（模式、快捷定时、自定义时间、目录、初始备注）。
- **图片附件（最多 4 张）**：支持 PNG / JPG / WebP / GIF，存入 DSH 附件库并在派发时作为**真实图片块**送给多模态模型。在新建输入框或**已有待办的备注区**直接 `Ctrl+V` 即可粘贴或追加截图；点缩略图可打开全屏灯箱预览（`Esc` 关闭），点单张 `✕` 可精确移除单图而不影响其他图片。派发前自动校验目标模型 `image` 能力。
- **定时执行**：采用主机本地时区（分钟精度），提供 `+15 分钟` / `+1 小时` / `明天 09:00` 快捷按钮与原生时间选择器，行内随时可修改或取消；错过的时间在下次启动后立即补派。

---

## 双勾选验收与列表编排 / Review, Search & Ordering

- **双勾选机制**：左框（方形）由 AI 调 `done` 或用户手点，标为「AI 已完成」并亮出 **「✓ 验收」** 主按钮；右框（圆形）仅限用户勾选，勾上后立即移入下方可折叠的「已完成」区块，再点一次可撤销验收。
- **搜索与状态筛选**：支持顶部作用域切换（当前会话 / 当前目录 / 全部）、实时关键词搜索（匹配标题 / 备注 / 目录）以及状态筛选芯片（全部 / 待验收 / 执行中 / 异常）。
- **三区拖拽与无障碍溢出菜单**：拖拽行首手柄提供「插入上方 / 放入作为子项 / 插入下方」三区可视化落点提示；行尾 `⋯` 溢出菜单完整提供「编辑、备注与贴图、定时、上移、下移、移出父容器、移到当前会话、重置派发、删除」，触屏与键盘用户无需拖拽即可完成全部操作。

---

## 设置中心与开发者日志 / Settings & Developer Log

![Settings and developer log](assets/screenshot-4.png)

点击标题栏设置或日志图标在面板内就地切换（不开新窗口）：

### 宿主机持久化设置（写入 `board.json`）

| 设置项 | 默认值 / 范围 | 说明 |
| --- | --- | --- |
| `autoContinue` | `true`（开启） | 回合结束自动接续与定时自动派发总开关 |
| `handoffSummary` | `true`（开启） | 自动新会话派发前无损追加源会话交接摘要 |
| `maxTurnSessions` | `10`（1–50） | 单次回合结束最多派发的新会话数，超出的留待下次回合 |
| `nudge` | `true`（开启） | 检测到长任务时主动提示是否拆分进 TODO 板 |
| `minChars` | `200`（10–10000） | 触发确定性规划提醒的最小字数 |
| `minEntries` | `2`（1–100） | 触发确定性规划提醒的最少阶段标记数 |

### 开发者日志

- **按需零开销**：平时不传输日志正文，出错时仅亮红点提示，点开后按游标增量拉取。
- **多维过滤与导出**：支持级别（`error` / `warn` / `info` / `debug`）、来源（本插件 / 其他 / 全部）与关键字过滤，支持一键复制与导出 `.txt`。
- **落盘与凭证脱敏**：持久化于 `${DSH_HOME}/todo-board/log.ndjson`（上限 256 KiB 自动截断，权限 `0o600`），每条日志落盘前与导出前均执行凭证脱敏；相同来源 host 的信任拒绝日志自动聚合防刷屏。

---

## 长任务先规划 / Plan a Long Task First

多阶段复杂任务可由三层协作引导模型先拆步骤再按顺序执行：

- **系统提示规则**：当前目录无待办且任务明显分多步时，模型会先询问是否拆成步骤。
- **`/todo <目标>` 命令**：一键把标准规划模板注入当前会话，模型给出清单并一次审批整批写入（`add` 的 `items` 支持最多 20 步，任意一步不合法则整批拒绝）。
- **`todo-board-planning` Skill**：内置拆分粒度、备注写法与模式选择指南，模型按需加载。
- **宿主机确定性提醒**：在 `agent/pre-step` 检查消息是否同时满足 `字数 ≥ minChars`、`阶段标记 ≥ minEntries`、当前目录无未完成待办且本会话未提醒过。

### 复制这段给模型

```
用 TODO 板把这件事拆成可执行的步骤，然后按顺序做。

【目标】<一句话说清最终要什么>
【边界】<不要做什么、必须遵守什么>
【完成标准】<怎么算做完；能跑命令/看结果最好>

拆分要求：
1. 每条一句话、彼此有顺序、能独立验收；一条只交付一件事，别把两件事塞一条；
2. 先给我看拆分结果，我确认后再写进板子；我说改就改；
3. 每条待办的备注（note）里写清：验收标准 + 已知的坑/前置条件；
4. 定好顺序后，用一次 action="add" 的 items 把整份计划写进去（一次审批），不要一条一条建。

执行要求：
5. 开始后每做完一条，立刻 action="done" 勾成「AI 已完成」，再取同目录下一条继续，不要停下来问我；
6. 中途要加步骤就告诉我，别自己闷着改范围。

（我没特别说的话：默认拆 3–8 步；建好后用 ask_user_question 问我「就按这个做（立刻开始）／只建清单不开始／我再改改」。）
```

> 上述模板在代码库中只有唯一真源（`lib/constants.js` 的 `PLAN_TEMPLATE`），由 `tools/check-template-parity.mjs` 在每次测试时与 README 逐字核对。

---

## 模型工具与安全边界 / Tool & Security

### `todo_board` 工具动作表

| action | 作用 | 需要审批 |
| --- | --- | --- |
| `list` | 列出当前目录未验收待办（`all: true` 列全部），含 id、顺序、父级与定时 | 否 |
| `done` / `reopen` | 打左勾 / 撤销左勾（仅翻转 AI 完成标记，不改内容、不删行、不派发） | 否 |
| `note` | 追加备注 | 否 |
| `add` | 新增单条或用 `items` 批量写入整份计划（支持 `mode` / `note` / `schedule` / `images`） | **是** |
| `schedule` | 设置或取消定时（传空字符串取消） | **是** |
| `update` | 修改标题 / 模式 / 目录 / 备注 / `parentId`（重挂父容器并防成环；整体校验再落盘） | **是** |
| `reorder` | 按 `ids` 调整同目录内执行顺序 | **是** |
| `remove` | 删除待办（自动提升子项避免孤儿，面板支持 120 秒撤销） | **是** |
| `dispatch` | 立即派发一条「未派发」待办 | **是** |

### 审批门与权限预设

模型写板子由装在 `tools/pre-execute` 的审批门强约束，白名单外默认失败关闭：

| DSH 权限预设 | 沙箱 | 审批档 | TODO 板表现 |
| --- | --- | --- | --- |
| **`workspace-write`**（推荐） | `workspace-write` | `ask` | ✅ 全功能可用，写板走原生审批弹窗 |
| `danger-full-access` | `danger-full-access` | `never` | ✅ 全功能可用，写板免弹窗直通（仅当真实沙箱为完全访问且实时审批档为 `never` 时放行） |
| `auto`（自动审查） | `danger-full-access` | `ask` | ⚠️ 上游自动审查可能拦截 `done` 导致续跑中断（详见 [`docs/report-auto-review-conflict.md`](docs/report-auto-review-conflict.md)） |

> `never` 配受限沙箱（`custom`）仍然拒绝写板并给出明确提示；读不到权限服务或投影抛错时一律安全退回询问。

### HTTP / SSE 路由围栏

全部三条插件路由（`/dsh-todo-board/api`、`/dsh-todo-board/image`、`/dsh-todo-board/events`）均优先委托 `ctx.get('connection').requestRejection(request)`，同时执行：
1. **Host / Origin / `bindHost` 信任校验**（防 DNS rebinding / CSRF，与 `dsh-client-connection@0.2.2` 162 项用例完全对表）；
2. **浏览器 `dsh-auth-*` 会话凭据校验**（本机进程 / `curl` / AI shell 返回 `401`，无法绕过审批门直接改板或订阅事件）。

---

## 架构与开发测试 / Architecture & Development

Host 端不直接 import 任何 `@deepseek-ai/*`，一切能力均经 `ctx` 注入；Client 端采用零依赖脚本构建为单一产物：

```
dsh-todo-board/
├─ cordis.patch.yml          向 profile 树注入 todo-board 插件行
├─ lib/                      Host 端 9 个模块
│  ├─ constants.js           版本、路由、默认设置、工具 Schema、PLAN_TEMPLATE
│  ├─ logger.js              NDJSON 轮转日志与凭证脱敏
│  ├─ ownership.js           会话归属推导、成环校验、删父重挂子项与孤儿自愈
│  ├─ store.js               原子持久化、120 秒撤销栈、附件校验与队列操作
│  ├─ dispatch.js            消息构造、非破坏性交接摘要、会话派生与回合钩子
│  ├─ scheduler.js           定时扫描、退避重试与 autoContinue 控制
│  ├─ tool.js                系统提示、审批门、todo_board 工具、Skill 与 /todo 命令
│  ├─ http.js                /api、/image、/events (SSE) 路由与 0.2.2 对表信任围栏
│  └─ index.js               Cordis 入口编排器
├─ src/client/               Client 端 11 个源码模块（01-constants.js ~ 11-entry.js）
├─ scripts/build-client.mjs  零依赖组装脚本 → 输出 client/client.js
├─ client/client.js          编译后的单一客户端分发产物
├─ assets/                   由真实组件在无头 Chrome 渲染的 4 张 2x 截图
└─ tools/                    自动化测试与截图生成工具集
```

### 本地命令

```sh
npm run build:client          # 从 src/client/*.js 构建 client/client.js
npm run check                 # 构建客户端并校验全部 Host / Client 文件语法
npm test                      # 运行 10 个自动化套件（宿主机/客户端烟测、HTTP/SSE、契约测试与模板对表）
npm run test:browser          # 在真实无头 Chrome 中验证浅深主题复选框、圆点隐藏态、右侧栏与剪贴板
node tools/capture-fixture.mjs # 使用真实组件重新生成 assets/screenshot-*.png
```

修改客户端后运行 `npm run build:client` 并刷新页面即可生效；修改 Host 端需重启 Profile / 桌面端。

### 已知限制 / Limitations

- 删除撤销栈驻留在进程内存（TTL 120 秒），重启 DSH 后清空；`clearVerified` 仅限面板触发。
- 定时仅支持单次本地绝对时间，暂不含周期 cron 规则；到点时 `resume` 要求目标会话仍存活。
- 代理不支持长连接时 SSE 会自动无缝退回 15 秒低频轮询（页面隐藏时暂停）。
- 内存日志环上限 500 条，更早记录保存在 `${DSH_HOME}/todo-board/log.ndjson`。

---

## License

[MIT](LICENSE)
