package main

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func strptr(s string) *string { return &s }

func TestBuildActionArgs(t *testing.T) {
	ch := &ChannelSpec{Name: "xiaohongshu"}
	act := &ActionSpec{
		Name: "search",
		Params: []ParamSpec{
			{Name: "query", Required: true, Type: "str"},
			{Name: "limit", Required: false, Type: "int"},
		},
		Backends: []string{"opencli", "bili"},
	}

	args, err := buildActionArgs(ch, act, map[string]string{"query": "AI 工具", "limit": "10"}, "", 0)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	want := []string{"xiaohongshu", "search", "AI 工具", "--limit", "10"}
	if strings.Join(args, "|") != strings.Join(want, "|") {
		t.Fatalf("args = %v, want %v", args, want)
	}

	// Missing required param
	if _, err := buildActionArgs(ch, act, map[string]string{"limit": "5"}, "", 0); err == nil {
		t.Fatal("expected error for missing required param")
	}

	// Param starting with dash is rejected
	if _, err := buildActionArgs(ch, act, map[string]string{"query": "-x"}, "", 0); err == nil {
		t.Fatal("expected error for dash-prefixed param")
	}

	// Unknown backend is rejected
	if _, err := buildActionArgs(ch, act, map[string]string{"query": "q"}, "nope", 0); err == nil {
		t.Fatal("expected error for unknown backend")
	}

	// Known backend and timeout are appended
	args, err = buildActionArgs(ch, act, map[string]string{"query": "q"}, "opencli", 30)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if strings.Join(args[3:], "|") != "--backend|opencli|--timeout|30" {
		t.Fatalf("unexpected tail args: %v", args)
	}
}

func TestParseEnvelope(t *testing.T) {
	raw := `{"schema_version": 1, "ok": true, "channel": "bilibili", "action": "search", "backend": "bili-cli",
	 "items": [{"title": "t", "url": "https://example.com", "author": "a", "published_at": null, "text": "x", "raw": {"k": 1}}],
	 "meta": {"elapsed_ms": 12}, "error": null}`
	env, err := parseEnvelope(raw)
	if err != nil {
		t.Fatalf("parse failed: %v", err)
	}
	if !env.OK || env.Channel != "bilibili" || len(env.Items) != 1 || env.Items[0].URL != "https://example.com" {
		t.Fatalf("unexpected envelope: %+v", env)
	}
	// Tolerates log lines before the JSON object
	noisy := "WARNING: something\n" + raw + "\n"
	if _, err := parseEnvelope(noisy); err != nil {
		t.Fatalf("expected to find envelope in noisy output: %v", err)
	}
	// Rejects non-envelope JSON
	if _, err := parseEnvelope(`{"hello": "world"}`); err == nil {
		t.Fatal("expected error for non-envelope JSON")
	}
}

func TestItemKeyAndTruncate(t *testing.T) {
	if k := itemKey(Item{URL: "https://x"}); k != "u:https://x" {
		t.Fatalf("unexpected key %q", k)
	}
	if k := itemKey(Item{Title: "长标题", Author: "作者"}); k != "t:长标题|作者" {
		t.Fatalf("unexpected key %q", k)
	}
	if got := truncate("你好世界", 2); got != "你好…" {
		t.Fatalf("truncate = %q", got)
	}
}

func TestWatchDue(t *testing.T) {
	day := time.Date(2026, 12, 31, 9, 30, 15, 0, time.Local)
	w := &Watch{DailyAt: "09:30"}
	if !watchDue(w, day) {
		t.Fatal("expected watch to be due at 09:30")
	}
	// A missed minute is caught up once later the same day.
	if !watchDue(w, day.Add(time.Hour)) {
		t.Fatal("expected missed schedule to be caught up later the same day")
	}
	// Before the scheduled minute it is not due yet.
	if watchDue(w, time.Date(2026, 12, 31, 9, 29, 30, 0, time.Local)) {
		t.Fatal("watch should not be due before its scheduled minute")
	}
	// Still only once per day.
	if watchDue(&Watch{DailyAt: "09:30", LastScheduledDate: "2026-12-31"}, day.Add(2*time.Hour)) {
		t.Fatal("watch should not run twice on the same day")
	}
	// Created after today's slot: wait until tomorrow's slot.
	late := &Watch{DailyAt: "09:30", CreatedAt: time.Date(2026, 12, 31, 10, 0, 0, 0, time.Local)}
	if watchDue(late, day.Add(2*time.Hour)) {
		t.Fatal("watch created after its slot should not catch up today")
	}
	if !watchDue(late, time.Date(2027, 1, 1, 9, 30, 5, 0, time.Local)) {
		t.Fatal("late-created watch should be due on the next day's slot")
	}
	if watchDue(&Watch{DailyAt: "25:00"}, day) {
		t.Fatal("invalid daily_at should never be due")
	}
	if watchDue(&Watch{}, day) {
		t.Fatal("manual-only watch should never be due")
	}
}

func TestWebhookURLs(t *testing.T) {
	raw := " https://a.example/hook\n\nhttps://b.example/hook \r\n"
	got := webhookURLs(raw)
	if len(got) != 2 || got[0] != "https://a.example/hook" || got[1] != "https://b.example/hook" {
		t.Fatalf("webhookURLs = %#v", got)
	}
	if len(webhookURLs("  \n ")) != 0 {
		t.Fatal("blank webhook should yield no URLs")
	}
	if validWebhookURL("ftp://x") || !validWebhookURL("http://x") || !validWebhookURL("https://x") {
		t.Fatal("validWebhookURL scheme check failed")
	}
}

func TestMergeSeen(t *testing.T) {
	merged, newly := mergeSeen([]string{"a", "b"}, []string{"b", "c", "d", "c"}, 3)
	if strings.Join(newly, ",") != "c,d" {
		t.Fatalf("newly = %v", newly)
	}
	if strings.Join(merged, ",") != "b,c,d" {
		t.Fatalf("merged = %v (expected trimmed to last 3)", merged)
	}
}

func TestWebhookPayloadShapes(t *testing.T) {
	items := []Item{{Title: "标题一", URL: "https://example.com/1"}}
	fs := webhookPayload("https://open.feishu.cn/open-apis/bot/v2/hook/x", "天天看", items)
	if fs["msg_type"] != "text" {
		t.Fatalf("feishu payload = %v", fs)
	}
	dt := webhookPayload("https://oapi.dingtalk.com/robot/send?access_token=x", "天天看", items)
	if dt["msgtype"] != "text" {
		t.Fatalf("dingtalk payload = %v", dt)
	}
	gen := webhookPayload("https://example.com/hook", "天天看", items)
	if gen["text"] == nil {
		t.Fatalf("generic payload = %v", gen)
	}
}

func TestFakeReachBinary(t *testing.T) {
	dir := t.TempDir()
	bin := filepath.Join(dir, "agent-reach")
	script := `#!/bin/sh
case "$1" in
  version) echo '{"schema_version":1,"ok":true,"action":"version","result":{"version":"9.9.9","install_method":"uv"},"error":null}' ;;
  channels) echo '{"schema_version":1,"ok":true,"channels":[{"name":"demo","description":"演示渠道","level":"default","login":null,"actions":[{"name":"search","help":"搜索","usage":"agent-reach demo search <query>","params":[{"name":"query","help":"关键词","required":true,"type":"str","default":null}],"backends":["public"],"public_web":[]}]}]}' ;;
  doctor) echo '{"schema_version":1,"ok":true,"action":"doctor","result":{"version":"9.9.9","channels":[{"channel":"demo","level":"default","status":"ready","problems":[],"hint":"","regressed":false}],"tools":[]},"error":null}' ;;
  *) echo '{"schema_version":1,"ok":true,"channel":"demo","action":"search","backend":"public","items":[{"title":"结果","url":"https://example.com","author":"","published_at":"","text":"hello"}],"meta":{"elapsed_ms":3},"error":null}' ;;
esac
`
	if err := os.WriteFile(bin, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	app, err := NewApp("test", bin, dir)
	if err != nil {
		t.Fatal(err)
	}
	defer app.Close()

	vi, err := app.reachVersion(context.Background())
	if err != nil || vi.Version != "9.9.9" {
		t.Fatalf("reachVersion = %+v, %v", vi, err)
	}
	cat, err := app.loadCatalog(context.Background(), true)
	if err != nil || cat.Channel("demo") == nil {
		t.Fatalf("loadCatalog = %+v, %v", cat, err)
	}
	doc, err := app.doctor(context.Background())
	if err != nil || len(doc.Channels) != 1 || doc.Channels[0].Status != "ready" {
		t.Fatalf("doctor = %+v, %v", doc, err)
	}
	ch := cat.Channel("demo")
	args, err := buildActionArgs(ch, ch.Action("search"), map[string]string{"query": "abc"}, "", 0)
	if err != nil {
		t.Fatal(err)
	}
	res, err := app.query(context.Background(), 10*time.Second, args...)
	if err != nil {
		t.Fatalf("query: %v", err)
	}
	if !res.Envelope.OK || len(res.Envelope.Items) != 1 || res.Envelope.Items[0].Title != "结果" {
		b, _ := json.Marshal(res.Envelope)
		t.Fatalf("unexpected query result: %s", b)
	}

	// A watch run against the fake binary should detect the item as new.
	w, err := app.watches.Save(&Watch{Name: "demo watch", Channel: "demo", Action: "search", Params: map[string]string{"query": "abc"}})
	if err != nil {
		t.Fatal(err)
	}
	out, err := app.watches.Run(context.Background(), w.ID, "manual")
	if err != nil {
		t.Fatalf("watch run: %v", err)
	}
	if !out.OK || out.Count != 1 || out.NewCount != 1 {
		t.Fatalf("first run expected 1 new item, got %+v", out)
	}
	out2, err := app.watches.Run(context.Background(), w.ID, "manual")
	if err != nil {
		t.Fatalf("second watch run: %v", err)
	}
	if out2.NewCount != 0 {
		t.Fatalf("second run should see no new items, got %+v", out2)
	}
}
