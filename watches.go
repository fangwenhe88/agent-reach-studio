package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

var dailyAtRE = regexp.MustCompile(`^([01]\d|2[0-3]):[0-5]\d$`)

// Watch is a saved query that runs on a daily schedule (or manually) and
// remembers which items it has already seen.
type Watch struct {
	ID                string            `json:"id"`
	Name              string            `json:"name"`
	Channel           string            `json:"channel"`
	Action            string            `json:"action"`
	Params            map[string]string `json:"params"`
	Backend           string            `json:"backend,omitempty"`
	DailyAt           string            `json:"daily_at,omitempty"` // "HH:MM" local time; empty = manual only
	Webhook           string            `json:"webhook,omitempty"`
	CreatedAt         time.Time         `json:"created_at"`
	LastRunAt         *time.Time        `json:"last_run_at,omitempty"`
	LastTrigger       string            `json:"last_trigger,omitempty"`
	LastOK            *bool             `json:"last_ok,omitempty"`
	LastError         string            `json:"last_error,omitempty"`
	LastCount         int               `json:"last_count"`
	LastNewCount      int               `json:"last_new_count"`
	LastScheduledDate string            `json:"last_scheduled_date,omitempty"`

	Seen []string `json:"seen,omitempty"`
}

// Sanitized returns a copy safe to send to the UI (without the seen ledger).
func (w *Watch) Sanitized() *Watch {
	cp := *w
	cp.Seen = nil
	return &cp
}

// WatchRunResult is what a watch run produces for the UI/job result.
type WatchRunResult struct {
	WatchID   string         `json:"watch_id"`
	Name      string         `json:"name"`
	Trigger   string         `json:"trigger"`
	OK        bool           `json:"ok"`
	Count     int            `json:"count"`
	NewCount  int            `json:"new_count"`
	NewItems  []Item         `json:"new_items"`
	Items     []Item         `json:"items,omitempty"`
	Backend   string         `json:"backend,omitempty"`
	ElapsedMs int64          `json:"elapsed_ms"`
	Error     *EnvelopeError `json:"error,omitempty"`
	Notified  bool           `json:"notified"`
	NotifyErr string         `json:"notify_error,omitempty"`
	At        time.Time      `json:"at"`
}

// RunRecord is one line in ~/.reach-studio/runs/<watch>.jsonl.
type RunRecord struct {
	At        time.Time      `json:"at"`
	Trigger   string         `json:"trigger"`
	OK        bool           `json:"ok"`
	Count     int            `json:"count"`
	NewCount  int            `json:"new_count"`
	Backend   string         `json:"backend,omitempty"`
	ElapsedMs int64          `json:"elapsed_ms"`
	Error     *EnvelopeError `json:"error,omitempty"`
	NewItems  []Item         `json:"new_items,omitempty"`
}

type watchFile struct {
	Watches []*Watch `json:"watches"`
}

// WatchManager owns watches.json and the daily scheduler.
type WatchManager struct {
	app      *App
	mu       sync.Mutex
	path     string
	list     []*Watch
	stop     chan struct{}
	stopOnce sync.Once
}

func NewWatchManager(a *App) *WatchManager {
	m := &WatchManager{app: a, path: filepath.Join(a.dataDir, "watches.json"), stop: make(chan struct{})}
	m.load()
	return m
}

func (m *WatchManager) load() {
	var f watchFile
	if err := readJSONFile(m.path, &f); err == nil && f.Watches != nil {
		m.list = f.Watches
	}
}

// caller must hold m.mu (or be in init before goroutines start).
func (m *WatchManager) saveLocked() {
	_ = writeJSONAtomic(m.path, watchFile{Watches: m.list})
}

func (m *WatchManager) List() []*Watch {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := make([]*Watch, 0, len(m.list))
	for _, w := range m.list {
		out = append(out, w.Sanitized())
	}
	return out
}

func (m *WatchManager) getLocked(id string) *Watch {
	for _, w := range m.list {
		if w.ID == id {
			return w
		}
	}
	return nil
}

func (m *WatchManager) Get(id string) *Watch {
	m.mu.Lock()
	defer m.mu.Unlock()
	w := m.getLocked(id)
	if w == nil {
		return nil
	}
	return w.Sanitized()
}

// Save creates a new watch (empty ID) or updates an existing one.
func (m *WatchManager) Save(in *Watch) (*Watch, error) {
	if strings.TrimSpace(in.Channel) == "" || strings.TrimSpace(in.Action) == "" {
		return nil, errors.New("channel and action are required")
	}
	if in.DailyAt != "" && !dailyAtRE.MatchString(in.DailyAt) {
		return nil, errors.New("daily_at must be HH:MM (24h) or empty")
	}
	hooks := webhookURLs(in.Webhook)
	if len(hooks) > 10 {
		return nil, errors.New("at most 10 webhooks per watch")
	}
	for _, u := range hooks {
		if !validWebhookURL(u) {
			return nil, errors.New("each webhook must be an http(s) URL")
		}
	}
	in.Webhook = strings.Join(hooks, "\n")
	if in.Params == nil {
		in.Params = map[string]string{}
	}

	m.mu.Lock()
	defer m.mu.Unlock()

	if in.ID == "" {
		w := *in
		w.ID = randomID("w_")
		w.CreatedAt = time.Now()
		w.Seen = nil
		w.LastRunAt = nil
		w.LastScheduledDate = ""
		m.list = append(m.list, &w)
		m.saveLocked()
		return w.Sanitized(), nil
	}

	w := m.getLocked(in.ID)
	if w == nil {
		return nil, errors.New("watch not found")
	}
	w.Name = in.Name
	w.Channel = in.Channel
	w.Action = in.Action
	w.Params = in.Params
	w.Backend = in.Backend
	w.DailyAt = in.DailyAt
	w.Webhook = in.Webhook
	m.saveLocked()
	return w.Sanitized(), nil
}

func (m *WatchManager) Delete(id string) bool {
	m.mu.Lock()
	defer m.mu.Unlock()
	for i, w := range m.list {
		if w.ID == id {
			m.list = append(m.list[:i], m.list[i+1:]...)
			m.saveLocked()
			_ = os.Remove(filepath.Join(m.app.dataDir, "runs", id+".jsonl"))
			return true
		}
	}
	return false
}

func (m *WatchManager) runsPath(id string) string {
	return filepath.Join(m.app.dataDir, "runs", id+".jsonl")
}

func (m *WatchManager) Runs(id string, limit int) []RunRecord {
	return readJSONLLast[RunRecord](m.runsPath(id), limit)
}

// watchDue reports whether a watch should fire now. Besides the exact HH:MM
// minute it also catches up a missed run once later the same day (for example
// when Reach Studio was not running at the scheduled minute), as long as the
// watch already existed at that time. LastScheduledDate stops a second run on
// the same day.
func watchDue(w *Watch, now time.Time) bool {
	if w.DailyAt == "" || !dailyAtRE.MatchString(w.DailyAt) {
		return false
	}
	if w.LastScheduledDate == now.Format("2006-01-02") {
		return false
	}
	hh, _ := strconv.Atoi(w.DailyAt[:2])
	mm, _ := strconv.Atoi(w.DailyAt[3:])
	sched := time.Date(now.Year(), now.Month(), now.Day(), hh, mm, 0, 0, now.Location())
	if now.Before(sched) {
		return false
	}
	// A watch created after today's scheduled time starts tomorrow.
	if !w.CreatedAt.IsZero() && w.CreatedAt.After(sched) {
		return false
	}
	return true
}

// webhookURLs splits the stored webhook field into individual URLs. The field
// holds one URL per line so a watch can notify several chats at once.
func webhookURLs(raw string) []string {
	var out []string
	for _, line := range strings.Split(raw, "\n") {
		if u := strings.TrimSpace(line); u != "" {
			out = append(out, u)
		}
	}
	return out
}

func validWebhookURL(u string) bool {
	return strings.HasPrefix(u, "http://") || strings.HasPrefix(u, "https://")
}

// mergeSeen adds new keys to the ledger and reports which ones were new.
func mergeSeen(existing, keys []string, capN int) (merged, newly []string) {
	seen := make(map[string]bool, len(existing))
	for _, k := range existing {
		seen[k] = true
	}
	merged = append([]string(nil), existing...)
	for _, k := range keys {
		if k == "" || seen[k] {
			continue
		}
		seen[k] = true
		merged = append(merged, k)
		newly = append(newly, k)
	}
	if capN > 0 && len(merged) > capN {
		merged = merged[len(merged)-capN:]
	}
	return merged, newly
}

// Run executes one watch now (or by schedule) and records the outcome.
func (m *WatchManager) Run(ctx context.Context, id, trigger string) (*WatchRunResult, error) {
	w := m.Get(id)
	if w == nil {
		return nil, errors.New("watch not found")
	}
	app := m.app
	cat, err := app.loadCatalog(ctx, false)
	if err != nil {
		return nil, err
	}
	ch := cat.Channel(w.Channel)
	if ch == nil {
		return nil, fmt.Errorf("unknown channel %q", w.Channel)
	}
	act := ch.Action(w.Action)
	if act == nil {
		return nil, fmt.Errorf("unknown action %q for %s", w.Action, w.Channel)
	}
	args, err := buildActionArgs(ch, act, w.Params, w.Backend, 0)
	if err != nil {
		return nil, err
	}

	exit, stdout, stderr, elapsed := app.runReach(ctx, 180*time.Second, args...)
	res := &WatchRunResult{
		WatchID:   w.ID,
		Name:      w.Name,
		Trigger:   trigger,
		ElapsedMs: elapsed.Milliseconds(),
		At:        time.Now(),
	}

	env, perr := parseEnvelope(stdout)
	var items []Item
	if perr != nil {
		msg := strings.TrimSpace(stderr)
		if msg == "" {
			msg = fmt.Sprintf("agent-reach exited with code %d", exit)
		}
		res.Error = &EnvelopeError{Code: "BAD_OUTPUT", Message: truncate(msg, 400)}
	} else {
		res.OK = env.OK
		res.Backend = env.Backend
		items = env.Items
		if !env.OK {
			res.Error = env.Error
		}
	}
	if items == nil {
		items = []Item{}
	}
	res.Items = items

	// Compute new items against the ledger and update the watch.
	keys := make([]string, 0, len(items))
	for _, it := range items {
		keys = append(keys, itemKey(it))
	}

	m.mu.Lock()
	live := m.getLocked(id)
	if live != nil {
		merged, newly := mergeSeen(live.Seen, keys, 1500)
		live.Seen = merged
		newlySet := make(map[string]bool, len(newly))
		for _, k := range newly {
			newlySet[k] = true
		}
		for _, it := range items {
			if newlySet[itemKey(it)] {
				res.NewItems = append(res.NewItems, it)
			}
		}
		now := res.At
		live.LastRunAt = &now
		live.LastTrigger = trigger
		ok := res.OK
		live.LastOK = &ok
		live.LastCount = len(items)
		live.LastNewCount = len(res.NewItems)
		if res.OK {
			live.LastError = ""
		} else if res.Error != nil {
			live.LastError = res.Error.Code + ": " + res.Error.Message
		}
		m.saveLocked()

		rec := RunRecord{
			At:        res.At,
			Trigger:   trigger,
			OK:        res.OK,
			Count:     res.Count,
			NewCount:  len(res.NewItems),
			Backend:   res.Backend,
			ElapsedMs: res.ElapsedMs,
			Error:     res.Error,
			NewItems:  res.NewItems,
		}
		rec.Count = len(items)
		_ = appendJSONL(m.runsPath(id), rec)
	}
	res.Count = len(items)
	res.NewCount = len(res.NewItems)
	m.mu.Unlock()

	if live == nil {
		return nil, errors.New("watch was deleted while running")
	}

	// Notify outside the lock. One URL per line; every configured chat gets the
	// same message, and a failure in one does not stop the others.
	hooks := webhookURLs(w.Webhook)
	if res.OK && len(res.NewItems) > 0 && len(hooks) > 0 {
		var errs []string
		for i, hook := range hooks {
			ok, herr := sendWebhook(ctx, hook, w.Name, res.NewItems)
			if ok {
				res.Notified = true
			}
			if herr != nil {
				if len(hooks) > 1 {
					errs = append(errs, fmt.Sprintf("webhook #%d: %v", i+1, herr))
				} else {
					errs = append(errs, herr.Error())
				}
			}
		}
		res.NotifyErr = strings.Join(errs, "; ")
	}
	return res, nil
}

// webhookPayload builds the body for Feishu, DingTalk or generic webhooks.
func webhookPayload(url, title string, items []Item) map[string]any {
	var b strings.Builder
	b.WriteString("【")
	b.WriteString(title)
	b.WriteString("】发现 ")
	b.WriteString(fmt.Sprintf("%d", len(items)))
	b.WriteString(" 条新内容\n")
	n := len(items)
	if n > 10 {
		n = 10
	}
	for i := 0; i < n; i++ {
		it := items[i]
		line := strings.TrimSpace(it.Title)
		if line == "" {
			line = truncate(strings.TrimSpace(it.Text), 60)
		}
		if line == "" {
			line = "(untitled)"
		}
		b.WriteString(fmt.Sprintf("%d. %s", i+1, line))
		if it.URL != "" {
			b.WriteString(" " + it.URL)
		}
		b.WriteString("\n")
	}
	if len(items) > n {
		b.WriteString(fmt.Sprintf("… 另有 %d 条，打开 Reach Studio 查看", len(items)-n))
	}
	text := strings.TrimSpace(b.String())

	switch {
	case strings.Contains(url, "feishu.cn"), strings.Contains(url, "larksuite.com"):
		return map[string]any{"msg_type": "text", "content": map[string]any{"text": text}}
	case strings.Contains(url, "dingtalk.com"):
		return map[string]any{"msgtype": "text", "text": map[string]any{"content": text}}
	default:
		return map[string]any{"text": text, "title": title, "items": items}
	}
}

func sendWebhook(ctx context.Context, url, title string, items []Item) (bool, error) {
	body, err := json.Marshal(webhookPayload(url, title, items))
	if err != nil {
		return false, err
	}
	reqCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(reqCtx, http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return false, err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return false, err
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
	if resp.StatusCode >= 300 {
		return false, fmt.Errorf("webhook returned HTTP %d", resp.StatusCode)
	}
	return true, nil
}

// StartScheduler launches the background daily ticker.
func (m *WatchManager) StartScheduler() {
	go func() {
		ticker := time.NewTicker(20 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-m.stop:
				return
			case now := <-ticker.C:
				m.tick(now)
			}
		}
	}()
}

func (m *WatchManager) Stop() {
	m.stopOnce.Do(func() { close(m.stop) })
}

func (m *WatchManager) tick(now time.Time) {
	m.mu.Lock()
	var due []string
	for _, w := range m.list {
		if watchDue(w, now) {
			w.LastScheduledDate = now.Format("2006-01-02")
			due = append(due, w.ID)
		}
	}
	if len(due) > 0 {
		m.saveLocked()
	}
	m.mu.Unlock()

	for _, id := range due {
		go func(watchID string) {
			ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
			defer cancel()
			_, _ = m.Run(ctx, watchID, "schedule")
		}(id)
	}
}
