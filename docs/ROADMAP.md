# Reach Studio Roadmap

> Goal: be the default local GUI for Agent-Reach users — small, fast, trustworthy, and always in sync with the official CLI.

## v0.1 — MVP (shipped in v0.1.0)

- [x] Go single binary, embedded frontend, `127.0.0.1:30142`, `-no-open` / `-port` / `-agent-reach` / `-data-dir`
- [x] Overview: Agent-Reach detection + doctor summary + per-channel status cards
- [x] Channels: catalog + status merge, `check` / `add` / `remove` jobs, login command copy + open terminal
- [x] Explore: dynamic parameter form from the `agent-reach channels` catalog, async run, item cards, history
- [x] Watches: create/edit/delete, daily `HH:MM` schedule, new-item diffing, run history (JSONL), Feishu/DingTalk/generic webhook
- [x] Onboarding when `agent-reach` is not installed
- [x] Release pipeline (GoReleaser), CI, install script, bilingual README

## v0.2 — 打磨与信任 (shipped in v0.2.0)

- [x] Result tools: keyword filter, copy one item, copy all links, export CSV / Markdown
- [x] One-click duplicate a watch
- [x] Test-webhook button (sends one sample message from the watch form)
- [x] Better error surfaces: map error codes / hints (`NEED_SETUP`, `NEED_LOGIN`, `RATE_LIMITED`, …) to one-click fixes
- [x] Backup / restore watches (export & import JSON; import never overwrites existing watches)

## v0.3 — 更强的自动化 (shipped in v0.3.0)

- [x] Result tools: sort options (default / newest / title) and "open all links in new tabs"
- [x] Watch templates ("keyword radar" for popular channels, "daily hot list" — built from the live catalog, never hard-coded)
- [x] Multiple webhooks per watch (one URL per line, up to 10, one failure does not block the rest)
- [x] Run a missed daily schedule once later the same day (catch-up on next start; a watch created after today's slot waits for tomorrow)
- [x] Command palette (⌘K / Ctrl K) with keyboard navigation
- [ ] Cron expressions
- [ ] Watch digests: daily/weekly summary of new items via webhook (Feishu card format)
- [ ] Compare runs: show which items were newly added vs. seen
- [ ] Settings: switch data dir, clear history
- [ ] UI: English / 日本語 localization following the system language; light theme follows `prefers-color-scheme`
- [ ] Mobile-friendly layout for tablet/second-screen use
- [ ] Optional: MCP server mode exposing explore + watches as tools for agents (streamable HTTP / stdio)

## v1.0 — 生态位

- [ ] Plugin-ish "dashboard widgets" for known channels (e.g. GitHub repo watch, Xiaohongshu keyword radar)
- [ ] Auto-detect Agent-Reach version changes and highlight new channels/actions
- [ ] Homebrew tap + Scoop bucket + `winget` manifest
- [ ] Docs site / demo GIF

## Non-goals

- No re-implementation of any scraping or login logic — Agent-Reach stays the single source of truth.
- No cloud service, no accounts, no telemetry.
- No storing of cookies / passwords / browser profiles.
- Not a generic agent chat UI or session dashboard.

## Keeping up with Agent-Reach

- Channel list, actions, parameters and usage strings are read at runtime from `agent-reach channels` (cached for 10 minutes in `~/.reach-studio/catalog.json`).
- Doctor statuses come from `agent-reach doctor`; error codes and hints are surfaced verbatim.
- If a future Agent-Reach release changes the envelope schema, bump the parser in `reach.go` and add a fixture to `reach_test.go`.

## How to help

- Try a channel we haven't tested, run `check`, and report mismatched parameters or hints in an issue.
- Add a screenshot of your workflow to Discussions.
- Pick any unchecked item above and open a PR — small, focused PRs are reviewed fastest.
