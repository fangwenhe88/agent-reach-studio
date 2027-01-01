# Reach Studio

简体中文 | [English](README.en.md)

**打开浏览器，搜遍 14 个平台；每天只把新出现的内容推给你。**

这是一个本地 Web 控制台，基于开源项目 [Agent-Reach](https://github.com/Panniantong/Agent-Reach) 构建：不用再背一堆 CLI 命令、翻 JSON 输出，点几下就能搜推特 / Reddit / YouTube / B 站 / 小红书 / GitHub……再把常看的搜索存成每日监控，只把**新出现**的内容推给你。

> 这是一个非官方社区项目（Unofficial community project），与 Agent-Reach 官方无隶属关系。
> Reach Studio 不重新实现任何抓取逻辑：它调用你本机的 `agent-reach` CLI、读取同一份 `~/.agent-reach` 状态，和命令行完全同步。

[![Go](https://img.shields.io/badge/Go-1.23+-00ADD8?logo=go&logoColor=white)](https://go.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/fangwenhe88/agent-reach-studio?color=2dd4a8)](https://github.com/fangwenhe88/agent-reach-studio/releases)
[![Stars](https://img.shields.io/github/stars/fangwenhe88/agent-reach-studio?style=social)](https://github.com/fangwenhe88/agent-reach-studio/stargazers)

![Reach Studio 总览](docs/screenshots/overview.png)

## 为什么做这个

[Agent-Reach](https://github.com/Panniantong/Agent-Reach) 让 AI Agent 免费读遍全网，但它目前只有 CLI 和云端 MCP：

- 14 个渠道，每个渠道有 1～4 个动作、各有必填参数，用 `--help` 一个个查很费劲；
- 想知道哪个渠道"还活着"，得自己跑 `doctor` / `check` 再读 JSON；
- 登录、补装依赖、启用/移除渠道，全要回到终端敲命令；
- 想每天盯一个关键词，只能自己写 cron + diff + 通知脚本。

**Reach Studio 把这些一次性补齐**——一个单文件二进制（内嵌前端）、只监听 `127.0.0.1`、零遥测。

## 功能

- **渠道总览** — 已启用 / 实测就绪 / 待处理数量一眼可见；每个渠道卡片直接「实测」「打开」。
- **一键体检** — 网页里触发 `agent-reach doctor`，显示每个渠道的问题与官方 hint。
- **渠道管理** — 启用（`add`）/ 移除（`remove`）渠道，需要登录的渠道一键复制 `agent-reach login <渠道>` 或在终端中打开。
- **探索台（Search Playground）** — 按渠道/动作自动生成参数表单（直接来自 `agent-reach channels` 的目录），运行后把信封里的 `items` 排成可读的卡片：标题、作者、时间、摘要、原链接。结果可以关键词筛选、按默认 / 最新发布 / 标题排序、新标签页一键打开全部链接、单条复制标题和链接、一键复制全部链接，或导出 CSV / Markdown。
- **每日监控（Watch）** — 把任意一次查询存成监控：每天固定时间自动跑，只报告**新增**条目，历史留档；错过当天的时间点，下次打开时当天会补跑一次。新建时可以从模板开始（关键词雷达、每日热榜，按本机渠道目录动态生成）。可选 Webhook 推送到飞书 / 钉钉或通用 JSON，支持每个监控填多个地址（每行一个），保存前一键发测试消息。已有监控可以「复制一份」。
- **命令面板** — 按 `⌘K`（Windows / Linux 上是 `Ctrl K`）快速跳转页面、新建或编辑监控、刷新体检、复制安装指令。
- **出错给出下一步** — 登录失效、渠道没启用、被限流或超时，结果面板直接给出对应按钮（打开登录窗口 / 一键启用修复）或处理建议，不用自己猜错误码。
- **备份与迁移** — 设置页可以把监控任务导出成 JSON，换电脑时再导入；只含任务设置，不含登录态和已读记录。
- **完全本地** — 只监听 `127.0.0.1`，不联网、不采集、不保存任何登录态；所有登录仍由 Agent-Reach 自己的独立浏览器完成。
- **单二进制** — Go 标准库 + 内嵌前端，`go build` 即得一个可执行文件，Windows / macOS / Linux 通用。

## 截图

| 探索台：选渠道、填参数、看结果 | 每日监控：只报新增 |
| --- | --- |
| ![探索](docs/screenshots/explore.png) | ![监控](docs/screenshots/watches.png) |

| 渠道：状态、用法、启用与登录 | 总览（深色） |
| --- | --- |
| ![渠道](docs/screenshots/channels.png) | ![总览](docs/screenshots/overview.png) |

## 快速开始

前置条件：本机已经装好 Agent-Reach（`agent-reach --version` 能跑通即可）。

还没装？把这句话交给你的 AI Agent 就行：

```text
帮我安装 Agent Reach：https://raw.githubusercontent.com/Panniantong/Agent-Reach/main/docs/install.md
```

或者自己手动装：

```bash
uv tool install https://github.com/Panniantong/Agent-Reach/releases/latest/download/agent-reach.zip
```

### 方式 A：下载预编译二进制（推荐）

到 [Releases](https://github.com/fangwenhe88/agent-reach-studio/releases) 下载对应平台的压缩包，解压后把 `reach-studio` 放到 `PATH` 里。

或者用安装脚本：

```bash
curl -fsSL https://raw.githubusercontent.com/fangwenhe88/agent-reach-studio/main/scripts/install.sh | sh
```

### 方式 B：`go install`

```bash
go install github.com/fangwenhe88/agent-reach-studio@latest
```

### 方式 C：从源码构建

```bash
git clone https://github.com/fangwenhe88/agent-reach-studio.git
cd agent-reach-studio
make build      # 先构建前端（需要 Node 20+），再编译内嵌二进制的 Go 程序
./reach-studio
```

### 启动

```bash
reach-studio
```

终端会打印控制台地址并自动打开浏览器：

```text
  Reach Studio v0.3.0
  Local console : http://127.0.0.1:30142
  Agent-Reach   : /home/you/.local/bin/agent-reach
  Data          : /home/you/.reach-studio
```

### 启动参数与环境变量

| 参数 | 环境变量 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `-port` / `-p` | `REACH_STUDIO_PORT` | `30142` | 监听端口 |
| `-hostname` / `-H` | `REACH_STUDIO_HOSTNAME` | `127.0.0.1` | 绑定地址（改成本机外地址前请读「数据与安全」） |
| `-no-open` | `REACH_STUDIO_NO_OPEN=1` | 关 | 不自动打开浏览器 |
| `-agent-reach` | `AGENT_REACH_BIN` | 自动查找 | 指定 `agent-reach` 可执行文件路径 |
| `-data-dir` | `REACH_STUDIO_DATA_DIR` | `~/.reach-studio` | 监控、历史、目录缓存放这里 |
| `-version` | — | — | 打印版本号并退出 |

## 它怎么工作

```text
┌──────────────────────────────┐
│  浏览器（内嵌前端，Go:embed）   │
│  总览 / 渠道 / 探索 / 监控     │
└──────────────┬───────────────┘
               │  REST + 轮询任务结果（仅 127.0.0.1）
┌──────────────▼───────────────┐
│         reach-studio（Go）     │
│  · 解析 agent-reach channels   │
│  · 构造参数 → 子进程执行 CLI    │
│  · 定时调度器（20s tick）       │
│  · 结果去重、历史、Webhook 通知  │
└───────┬──────────────┬───────┘
        │ exec         │ 读 / 写
┌───────▼──────┐ ┌─────▼──────────────────┐
│ agent-reach  │ │ ~/.agent-reach/state   │
│  （官方 CLI） │ │ ~/.reach-studio/       │
└──────────────┘ └────────────────────────┘
```

- 前端是零依赖 TypeScript，用 esbuild 打包后通过 `go:embed` 嵌进二进制，运行时不需要 Node。
- 后端只用 Go 标准库，没有第三方依赖；每个渠道有哪些动作、参数，直接读 `agent-reach channels` 的 JSON 目录，Agent-Reach 更新渠道后这里自动跟上。
- 所有跑 `agent-reach` 的操作都是异步任务：`POST` 立即返回任务 id，前端轮询 `/api/jobs/{id}`；耗时操作（`add`、`check`、`doctor`、一次搜索）不会把页面卡住。
- 监控把每次结果写成 JSONL，并用「已见条目集合」去重，只把新条目发通知（Webhook 自动识别飞书 / 钉钉机器人格式，其他地址发通用 JSON；每行一个地址时可同时通知多个群）。定时调度器每 20 秒检查一次，错过当天时间点的任务会在当天下一次检查时补跑一次。

## 数据与安全

- **只监听 `127.0.0.1`**：默认只有本机能访问。如果你用 `-hostname 0.0.0.0` 暴露出去，任何能连上这个地址的人都能用你的 Agent-Reach 跑查询——请只在可信网络里这么做。
- **不保存登录态**：Reach Studio 不读写任何 cookie / 密码 / 浏览器配置。需要登录的渠道会引导你运行 `agent-reach login <渠道>`，登录发生在 Agent-Reach 自己的独立浏览器里。
- **不联网、无遥测**：唯一的外部请求是你在探索台/监控里触发的 `agent-reach` 命令本身，以及你主动配置的 Webhook。
- **本地数据**：`~/.reach-studio/` 下只有 `catalog.json`（渠道目录缓存）、`history.jsonl`（查询历史，保留最近 200 条）、`watches.json`（监控配置）、`runs/<id>.jsonl`（监控运行记录）。都可以随时删除。

## 常见问题

**为什么某个渠道显示「未实测」？**
刚装好 Agent-Reach、还没跑过 `check`/`doctor` 的渠道会显示未实测，点一下卡片上的「实测」即可。`未添加` 表示该渠道没启用，到「渠道」页点「启用」。

**为什么搜索失败，提示 `UPSTREAM_BROKEN` / `PLATFORM_BLOCKED`？**
这是 Agent-Reach 或目标平台返回的错误，Reach Studio 会把错误码、消息和官方 hint 原样显示出来。可以按 hint 处理（比如更新 Agent-Reach、重新登录、稍后再试）。

**需要我在网页里输入账号密码吗？**
不需要。Reach Studio 没有任何登录表单，也不会碰你的账号。登录走 `agent-reach login <渠道>`。

**会不会和命令行冲突？**
不会。两边读写的是同一份 `~/.agent-reach` 状态，网页里启用的渠道回到终端也能用，反之亦然。

**它和 Agent-Reach 官方是什么关系？**
没有关系。这是社区做的第三方控制台，Agent-Reach 的功劳全部属于 [@Panniantong](https://github.com/Panniantong) 和它的贡献者。

## 路线图

见 [docs/ROADMAP.md](docs/ROADMAP.md)。近期方向：

- [x] 结果筛选/排序、打开全部链接、单条复制、导出 CSV / Markdown（v0.2.0–v0.3.0）
- [x] 监控模板（关键词雷达 / 每日热榜）、多 Webhook、错过补跑、命令面板 ⌘K（v0.3.0）
- [ ] 每日 / 每周汇总 Digest、cron 表达式
- [ ] 英文 / 日文界面，跟随系统语言；浅色主题
- [ ] 可选：MCP 模式（把探索台和监控暴露成 MCP 工具给 Agent 用）

## 开发

```bash
# 依赖：Go 1.23+；改前端需要 Node 20+
npm install            # 安装 esbuild + typescript
npm run build          # 打包 web/app.ts → web/dist/app.js
go build -o reach-studio .   # 或 make build（会先构建前端）
go test ./...          # 单元测试（含用假 CLI 脚本跑通完整流程）
go vet ./...
```

仓库结构：

```text
main.go      入口、静态资源内嵌、打开浏览器/终端
api.go       REST API、路由、安全响应头
reach.go     调 agent-reach CLI：目录、体检、参数构造、信封解析
jobs.go      异步任务管理（POST 返回任务 id，前端轮询）
watches.go   监控：定时调度、去重、运行记录、Webhook
store.go     数据目录、原子写、JSONL 追加、历史
reach_test.go 单元测试
web/         前端（index.html / styles.css / app.ts / dist/app.js）
scripts/     install.sh 安装脚本
docs/        截图与路线图
```

欢迎 Issue 和 PR——哪怕只是报告「某个渠道在新版 Agent-Reach 下参数变了」也很有帮助。

## 致谢

- [Agent-Reach](https://github.com/Panniantong/Agent-Reach) — 没有它就没有这个控制台。
- 所有给 Agent-Reach 贡献渠道适配器和修 bug 的人。

## License

[MIT](LICENSE)
