# Reach Studio

[简体中文](README.md) | English

**Open a browser, search 14 platforms in one place — and get a daily digest of only what's new.**

A local web console built on top of [Agent-Reach](https://github.com/Panniantong/Agent-Reach): no more memorizing CLI flags or reading raw JSON. See the status of all 14 channels at a glance, click a few times to search X / Reddit / YouTube / Bilibili / Xiaohongshu / GitHub and more — then save any search as a daily watch that only reports **new** items.

> Unofficial community project. Not affiliated with Agent-Reach.
> Reach Studio does not re-implement any scraping: it shells out to the official `agent-reach` CLI and reads the same `~/.agent-reach` state, so the web UI and the terminal stay in sync.

[![Go](https://img.shields.io/badge/Go-1.23+-00ADD8?logo=go&logoColor=white)](https://go.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/fangwenhe88/agent-reach-studio?color=2dd4a8)](https://github.com/fangwenhe88/agent-reach-studio/releases)
[![Stars](https://img.shields.io/github/stars/fangwenhe88/agent-reach-studio?style=social)](https://github.com/fangwenhe88/agent-reach-studio/stargazers)

![Reach Studio overview](docs/screenshots/overview.png)

## Why this exists

[Agent-Reach](https://github.com/Panniantong/Agent-Reach) gives AI agents free eyes on the internet, but today it ships as a CLI and a cloud MCP only:

- 14 channels, 1–4 actions each, every action with its own parameters — you keep running `--help`;
- checking which channels actually work means running `doctor` / `check` and parsing JSON yourself;
- logging in, installing dependencies, adding/removing channels all live in the terminal;
- tracking a keyword daily means writing your own cron + diff + notification script.

**Reach Studio fills that gap with a single binary** (frontend embedded, bound to `127.0.0.1`, zero telemetry).

## Features

- **Channel overview** — enabled / verified-ready / needs-attention counts at a glance; one-click `check` and jump-to-playground on every channel card.
- **One-click doctor** — triggers `agent-reach doctor` from the browser and shows each channel's problems with the official hint.
- **Channel management** — enable (`add`) / remove (`remove`) channels; for channels that need login, copy `agent-reach login <channel>` or open it in a terminal.
- **Search Playground** — parameter forms are generated from the `agent-reach channels` catalog, and results are rendered as readable cards: title, author, time, snippet, link. Filter results by keyword, sort by default / newest / title, open all links in new tabs, copy one item's title and link, copy all links, or export CSV / Markdown.
- **Daily Watches** — save any search as a watch: runs every day at a fixed time, reports only **new** items, keeps run history, and catches up a missed run once later the same day. Start from a template (keyword radar, daily hot list — generated from your live channel catalog). Push to Feishu / DingTalk or any JSON webhook, with multiple URLs per watch (one per line) and a "send test message" button. Any watch can be duplicated with one click.
- **Command palette** — press `⌘K` (or `Ctrl K`) to jump between pages, create or edit a watch, re-run doctor, or copy the install prompt.
- **Errors tell you what to do next** — expired login, channel not enabled, rate limits or timeouts come with a one-click fix button (open login window / enable channel) or a concrete next step instead of a bare error code.
- **Backup & migration** — export your watches as JSON from Settings and import them on another machine; only settings are included, never credentials or the seen ledger.
- **Local-first** — listens on `127.0.0.1` only, no network calls of its own, no telemetry, never stores credentials; logins still happen inside Agent-Reach's own browser profile.
- **Single binary** — Go standard library + embedded frontend; `go build` produces one executable for Windows, macOS and Linux.

## Screenshots

| Playground: pick a channel, fill params, read results | Watches: only report what's new |
| --- | --- |
| ![Explore](docs/screenshots/explore.png) | ![Watches](docs/screenshots/watches.png) |

| Channels: status, usage, login | Overview (dark) |
| --- | --- |
| ![Channels](docs/screenshots/channels.png) | ![Overview](docs/screenshots/overview.png) |

## Quick start

Prerequisite: Agent-Reach is installed on the same machine (`agent-reach --version` works).

Not installed yet? Hand this line to your AI agent:

```text
Install Agent Reach for me: https://raw.githubusercontent.com/Panniantong/Agent-Reach/main/docs/install.md
```

Or do it manually:

```bash
uv tool install https://github.com/Panniantong/Agent-Reach/releases/latest/download/agent-reach.zip
```

### Option A — prebuilt binary (recommended)

Download the archive for your platform from [Releases](https://github.com/fangwenhe88/agent-reach-studio/releases), unpack it and put `reach-studio` on your `PATH`.

Or use the installer script:

```bash
curl -fsSL https://raw.githubusercontent.com/fangwenhe88/agent-reach-studio/main/scripts/install.sh | sh
```

### Option B — `go install`

```bash
go install github.com/fangwenhe88/agent-reach-studio@latest
```

### Option C — build from source

```bash
git clone https://github.com/fangwenhe88/agent-reach-studio.git
cd agent-reach-studio
make build      # builds the frontend (Node 20+) then the Go binary with embedded assets
./reach-studio
```

### Run

```bash
reach-studio
```

It prints the console URL and opens your browser:

```text
  Reach Studio v0.3.0
  Local console : http://127.0.0.1:30142
  Agent-Reach   : /home/you/.local/bin/agent-reach
  Data          : /home/you/.reach-studio
```

### Flags and environment variables

| Flag | Env | Default | Description |
| --- | --- | --- | --- |
| `-port` / `-p` | `REACH_STUDIO_PORT` | `30142` | Port to listen on |
| `-hostname` / `-H` | `REACH_STUDIO_HOSTNAME` | `127.0.0.1` | Bind address (read "Data & security" before exposing it) |
| `-no-open` | `REACH_STUDIO_NO_OPEN=1` | off | Do not open the browser |
| `-agent-reach` | `AGENT_REACH_BIN` | auto-detected | Path to the `agent-reach` binary |
| `-data-dir` | `REACH_STUDIO_DATA_DIR` | `~/.reach-studio` | Where watches, history and catalog cache live |
| `-version` | — | — | Print version and exit |

## How it works

```text
┌──────────────────────────────┐
│  Browser (embedded frontend)  │
│  Overview / Channels / Explore│
│  / Watches                    │
└──────────────┬───────────────┘
               │  REST + job polling (127.0.0.1 only)
┌──────────────▼───────────────┐
│        reach-studio (Go)      │
│  · parses agent-reach catalog │
│  · builds args → exec CLI     │
│  · scheduler (20s tick)       │
│  · dedupe, history, webhooks  │
└───────┬──────────────┬───────┘
        │ exec         │ read / write
┌───────▼──────┐ ┌─────▼──────────────────┐
│ agent-reach  │ │ ~/.agent-reach/state   │
│ (official)   │ │ ~/.reach-studio/       │
└──────────────┘ └────────────────────────┘
```

- The frontend is dependency-free TypeScript bundled with esbuild and embedded via `go:embed` — no Node needed at runtime.
- The backend uses only the Go standard library. Channel actions and parameters come from the `agent-reach channels` JSON catalog, so new Agent-Reach releases are picked up automatically.
- Every operation that runs `agent-reach` is an async job: `POST` returns a job id immediately and the UI polls `/api/jobs/{id}`.
- Watches store each run as JSONL and keep a "seen" set per watch so notifications only contain new items (Feishu / DingTalk payloads are detected automatically, anything else gets generic JSON; one URL per line notifies several chats at once). The scheduler ticks every 20 seconds and catches up a missed daily slot once later the same day.

## Data & security

- **Loopback only**: binds `127.0.0.1` by default. If you pass `-hostname 0.0.0.0`, anyone who can reach that address can run Agent-Reach queries with your session — only do this on a trusted network.
- **No stored credentials**: Reach Studio never reads or writes cookies, passwords or browser profiles. Channels that need login are handled by `agent-reach login <channel>` in Agent-Reach's own browser.
- **No telemetry**: the only outbound traffic is the `agent-reach` command you trigger, plus webhooks you configure yourself.
- **Local data**: `~/.reach-studio/` contains `catalog.json`, `history.jsonl` (last 200 queries), `watches.json` and `runs/<id>.jsonl`. Safe to delete at any time.

## FAQ

**Why does a channel show "untested"?**
Fresh Agent-Reach installs haven't run `check`/`doctor` yet. Hit "Check" on the card. "Not added" means the channel isn't enabled yet — enable it on the Channels page.

**Why did a search fail with `UPSTREAM_BROKEN` / `PLATFORM_BLOCKED`?**
That error comes from Agent-Reach or the platform itself; Reach Studio shows the error code, message and official hint verbatim. Follow the hint (update Agent-Reach, re-login, retry later).

**Do I type my password into the web page?**
No. There is no login form. Login happens through `agent-reach login <channel>`.

**Will it conflict with the CLI?**
No. Both read and write the same `~/.agent-reach` state; channels enabled in the web UI work in the terminal and vice versa.

**Is this an official Agent-Reach project?**
No. It's a community-built third-party console. All credit for Agent-Reach goes to [@Panniantong](https://github.com/Panniantong) and its contributors.

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md). Near-term ideas:

- [x] Result filtering/sorting, open all links, copy single item, export CSV / Markdown (v0.2.0–v0.3.0)
- [x] Watch templates (keyword radar / daily hot list), multiple webhooks, missed-schedule catch-up, ⌘K command palette (v0.3.0)
- [ ] Daily / weekly watch digests and cron expressions
- [ ] English / Japanese UI following the system language; light theme
- [ ] Optional: an MCP mode exposing the playground and watches as tools for agents

## Development

```bash
# Requirements: Go 1.23+; Node 20+ only if you change the frontend
npm install                  # esbuild + typescript
npm run build                # web/app.ts → web/dist/app.js
go build -o reach-studio .   # or `make build` (builds the frontend first)
go test ./...                # unit tests (incl. a fake CLI end-to-end flow)
go vet ./...
```

Repository layout:

```text
main.go       entry point, embedded assets, browser/terminal helpers
api.go        REST API, routes, security headers
reach.go      agent-reach CLI: catalog, doctor, arg building, envelope parsing
jobs.go       async job manager (POST returns id, UI polls)
watches.go    watches: scheduler, dedupe, run records, webhooks
store.go      data dir, atomic writes, JSONL, history
reach_test.go unit tests
web/          frontend (index.html / styles.css / app.ts / dist/app.js)
scripts/      install.sh
docs/         screenshots and roadmap
```

Issues and PRs are welcome — even just reporting "channel X changed its parameters in the latest Agent-Reach" helps.

## Credits

- [Agent-Reach](https://github.com/Panniantong/Agent-Reach) — this project would not exist without it.
- Everyone who contributes channel adapters and fixes to Agent-Reach.

## License

[MIT](LICENSE)
