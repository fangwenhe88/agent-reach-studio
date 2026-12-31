package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// CLIResult is the job result of one agent-reach invocation.
type CLIResult struct {
	ExitCode  int       `json:"exit_code"`
	ElapsedMs int64     `json:"elapsed_ms"`
	Stderr    string    `json:"stderr,omitempty"`
	Envelope  *Envelope `json:"envelope"`
}

type studioInfo struct {
	Version   string    `json:"version"`
	DataDir   string    `json:"data_dir"`
	StartedAt time.Time `json:"started_at"`
}

type reachInfo struct {
	Found         bool   `json:"found"`
	Path          string `json:"path,omitempty"`
	Version       string `json:"version,omitempty"`
	InstallMethod string `json:"install_method,omitempty"`
	VersionError  string `json:"version_error,omitempty"`
}

type watchStats struct {
	Total      int `json:"total"`
	Failing    int `json:"failing"`
	NewLast24h int `json:"new_last_24h"`
}

type overviewResponse struct {
	Studio      studioInfo     `json:"studio"`
	Reach       reachInfo      `json:"reach"`
	Doctor      *DoctorResult  `json:"doctor"`
	DoctorError string         `json:"doctor_error,omitempty"`
	State       map[string]any `json:"state"`
	WatchStats  watchStats     `json:"watch_stats"`
}

func (a *App) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{"ok": true, "version": a.version})
	})
	mux.HandleFunc("GET /api/overview", a.handleOverview)
	mux.HandleFunc("GET /api/catalog", a.handleCatalog)
	mux.HandleFunc("GET /api/history", a.handleHistory)

	mux.HandleFunc("GET /api/jobs/{id}", a.handleJob)
	mux.HandleFunc("POST /api/doctor", a.handleDoctor)
	mux.HandleFunc("POST /api/check", a.handleCheck)
	mux.HandleFunc("POST /api/channels/add", a.handleChannelAdd)
	mux.HandleFunc("POST /api/channels/remove", a.handleChannelRemove)
	mux.HandleFunc("POST /api/run", a.handleRun)
	mux.HandleFunc("POST /api/login/open", a.handleLoginOpen)

	mux.HandleFunc("GET /api/watches", a.handleWatchesList)
	mux.HandleFunc("POST /api/watches", a.handleWatchSave)
	mux.HandleFunc("POST /api/watches/import", a.handleWatchImport)
	mux.HandleFunc("DELETE /api/watches/{id}", a.handleWatchDelete)
	mux.HandleFunc("POST /api/watches/{id}/run", a.handleWatchRun)
	mux.HandleFunc("GET /api/watches/{id}/runs", a.handleWatchRuns)
	mux.HandleFunc("POST /api/webhook/test", a.handleWebhookTest)

	mux.Handle("GET /", staticHandler())

	return securityHeaders(mux)
}

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'")
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, status int, err error) {
	writeJSON(w, status, map[string]string{"error": err.Error()})
}

func readBody(r *http.Request, v any) error {
	defer r.Body.Close()
	data, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if err != nil {
		return err
	}
	if len(data) == 0 {
		return errors.New("empty request body")
	}
	if err := json.Unmarshal(data, v); err != nil {
		return fmt.Errorf("invalid JSON: %w", err)
	}
	return nil
}

// ── overview ────────────────────────────────────────────────────────────────

func readReachState() map[string]any {
	home, err := os.UserHomeDir()
	if err != nil {
		return map[string]any{}
	}
	var state map[string]any
	if err := readJSONFile(filepath.Join(home, ".agent-reach", "state.json"), &state); err != nil || state == nil {
		return map[string]any{}
	}
	// Keep only fields that are useful and non-sensitive.
	out := map[string]any{}
	for _, k := range []string{"version", "channels", "removed_defaults", "tools", "checks", "skill"} {
		if v, ok := state[k]; ok {
			out[k] = v
		}
	}
	return out
}

func (a *App) handleOverview(w http.ResponseWriter, r *http.Request) {
	resp := overviewResponse{
		Studio: studioInfo{Version: a.version, DataDir: a.dataDir, StartedAt: a.startedAt},
		State:  readReachState(),
	}
	bin := a.findBinary()
	resp.Reach.Found = bin != ""
	resp.Reach.Path = bin
	if bin != "" {
		vi, err := a.reachVersion(r.Context())
		if err != nil {
			resp.Reach.VersionError = err.Error()
		} else {
			resp.Reach.Version = vi.Version
			resp.Reach.InstallMethod = vi.InstallMethod
		}
		doc, derr := a.doctor(r.Context())
		if derr != nil {
			resp.DoctorError = derr.Error()
		} else {
			resp.Doctor = doc
		}
	}

	ws := a.watches.List()
	stats := watchStats{Total: len(ws)}
	cutoff := time.Now().Add(-24 * time.Hour)
	for _, wt := range ws {
		if wt.LastOK != nil && !*wt.LastOK {
			stats.Failing++
		}
		if wt.LastRunAt != nil && wt.LastRunAt.After(cutoff) {
			stats.NewLast24h += wt.LastNewCount
		}
	}
	resp.WatchStats = stats
	writeJSON(w, http.StatusOK, resp)
}

func (a *App) handleCatalog(w http.ResponseWriter, r *http.Request) {
	force := r.URL.Query().Get("refresh") == "1"
	cat, err := a.loadCatalog(r.Context(), force)
	if err != nil {
		writeErr(w, http.StatusServiceUnavailable, err)
		return
	}
	writeJSON(w, http.StatusOK, cat)
}

func (a *App) handleHistory(w http.ResponseWriter, r *http.Request) {
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit <= 0 || limit > 100 {
		limit = 30
	}
	recs := a.history.List(limit)
	if recs == nil {
		recs = []HistoryRecord{}
	}
	// Newest first.
	for i, j := 0, len(recs)-1; i < j; i, j = i+1, j-1 {
		recs[i], recs[j] = recs[j], recs[i]
	}
	writeJSON(w, http.StatusOK, map[string]any{"records": recs})
}

// ── jobs ────────────────────────────────────────────────────────────────────

func (a *App) handleJob(w http.ResponseWriter, r *http.Request) {
	job, ok := a.jobs.Get(r.PathValue("id"))
	if !ok {
		writeErr(w, http.StatusNotFound, errors.New("job not found"))
		return
	}
	writeJSON(w, http.StatusOK, job)
}

// query runs one CLI invocation and parses its JSON envelope.
func (a *App) query(ctx context.Context, timeout time.Duration, args ...string) (*CLIResult, error) {
	exit, out, errS, el := a.runReach(ctx, timeout, args...)
	env, perr := parseEnvelope(out)
	if perr != nil {
		if exit == 124 {
			return nil, errors.New("agent-reach timed out")
		}
		msg := strings.TrimSpace(errS)
		if msg == "" {
			msg = truncate(strings.TrimSpace(out), 300)
		}
		if msg == "" {
			msg = fmt.Sprintf("agent-reach produced no output (exit %d)", exit)
		}
		return nil, errors.New(msg)
	}
	return &CLIResult{
		ExitCode:  exit,
		ElapsedMs: el.Milliseconds(),
		Stderr:    truncate(strings.TrimSpace(errS), 2000),
		Envelope:  env,
	}, nil
}

func (a *App) handleDoctor(w http.ResponseWriter, r *http.Request) {
	job := a.jobs.Start("doctor", "agent-reach doctor", func(ctx context.Context) (any, error) {
		return a.query(ctx, 60*time.Second, "doctor")
	})
	writeJSON(w, http.StatusAccepted, job)
}

func (a *App) handleCheck(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Channel string `json:"channel"`
	}
	if err := readBody(r, &req); err != nil {
		writeErr(w, http.StatusBadRequest, err)
		return
	}
	if !validChannelName(req.Channel) {
		writeErr(w, http.StatusBadRequest, errors.New("invalid channel name"))
		return
	}
	job := a.jobs.Start("check", "check "+req.Channel, func(ctx context.Context) (any, error) {
		return a.query(ctx, 6*time.Minute, "check", req.Channel)
	})
	writeJSON(w, http.StatusAccepted, job)
}

func (a *App) handleChannelAdd(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Channel string `json:"channel"`
	}
	if err := readBody(r, &req); err != nil {
		writeErr(w, http.StatusBadRequest, err)
		return
	}
	if !validChannelName(req.Channel) {
		writeErr(w, http.StatusBadRequest, errors.New("invalid channel name"))
		return
	}
	job := a.jobs.Start("add", "add "+req.Channel, func(ctx context.Context) (any, error) {
		return a.query(ctx, 15*time.Minute, "add", req.Channel)
	})
	writeJSON(w, http.StatusAccepted, job)
}

func (a *App) handleChannelRemove(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Channel string `json:"channel"`
	}
	if err := readBody(r, &req); err != nil {
		writeErr(w, http.StatusBadRequest, err)
		return
	}
	if !validChannelName(req.Channel) {
		writeErr(w, http.StatusBadRequest, errors.New("invalid channel name"))
		return
	}
	job := a.jobs.Start("remove", "remove "+req.Channel, func(ctx context.Context) (any, error) {
		return a.query(ctx, 5*time.Minute, "remove", req.Channel)
	})
	writeJSON(w, http.StatusAccepted, job)
}

type runRequest struct {
	Channel string            `json:"channel"`
	Action  string            `json:"action"`
	Params  map[string]string `json:"params"`
	Backend string            `json:"backend"`
	Timeout int               `json:"timeout"`
}

func (a *App) handleRun(w http.ResponseWriter, r *http.Request) {
	var req runRequest
	if err := readBody(r, &req); err != nil {
		writeErr(w, http.StatusBadRequest, err)
		return
	}
	cat, err := a.loadCatalog(r.Context(), false)
	if err != nil {
		writeErr(w, http.StatusServiceUnavailable, err)
		return
	}
	ch := cat.Channel(req.Channel)
	if ch == nil {
		writeErr(w, http.StatusBadRequest, fmt.Errorf("unknown channel %q", req.Channel))
		return
	}
	act := ch.Action(req.Action)
	if act == nil {
		writeErr(w, http.StatusBadRequest, fmt.Errorf("unknown action %q for channel %s", req.Action, req.Channel))
		return
	}
	args, err := buildActionArgs(ch, act, req.Params, req.Backend, req.Timeout)
	if err != nil {
		writeErr(w, http.StatusBadRequest, err)
		return
	}

	label := req.Channel + " " + req.Action
	job := a.jobs.Start("run", label, func(ctx context.Context) (any, error) {
		res, err := a.query(ctx, 170*time.Second, args...)
		if err != nil {
			return nil, err
		}
		rec := HistoryRecord{
			At:        time.Now(),
			Channel:   req.Channel,
			Action:    req.Action,
			Params:    req.Params,
			OK:        res.Envelope.OK,
			Count:     len(res.Envelope.Items),
			ElapsedMs: res.ElapsedMs,
			Backend:   res.Envelope.Backend,
			Error:     res.Envelope.Error,
		}
		items := res.Envelope.Items
		if len(items) > 20 {
			items = items[:20]
		}
		rec.Items = items
		a.history.Append(rec)
		return res, nil
	})
	writeJSON(w, http.StatusAccepted, job)
}

func (a *App) handleLoginOpen(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Channel string `json:"channel"`
	}
	if err := readBody(r, &req); err != nil {
		writeErr(w, http.StatusBadRequest, err)
		return
	}
	if !validChannelName(req.Channel) {
		writeErr(w, http.StatusBadRequest, errors.New("invalid channel name"))
		return
	}
	cmdline := "agent-reach login " + req.Channel
	err := openTerminalWithCommand(cmdline)
	resp := map[string]any{"opened": err == nil, "command": cmdline}
	if err != nil {
		resp["error"] = err.Error()
	}
	writeJSON(w, http.StatusOK, resp)
}

// ── watches ─────────────────────────────────────────────────────────────────

func (a *App) handleWatchesList(w http.ResponseWriter, r *http.Request) {
	list := a.watches.List()
	if list == nil {
		list = []*Watch{}
	}
	writeJSON(w, http.StatusOK, map[string]any{"watches": list})
}

// validateWatch checks channel/action/params against the catalog when it is
// available. An unavailable catalog is not fatal: the watch still saves and
// will be validated at run time.
func (a *App) validateWatch(ctx context.Context, in *Watch) error {
	cat, err := a.loadCatalog(ctx, false)
	if err != nil {
		return nil
	}
	ch := cat.Channel(in.Channel)
	if ch == nil {
		return fmt.Errorf("unknown channel %q", in.Channel)
	}
	act := ch.Action(in.Action)
	if act == nil {
		return fmt.Errorf("unknown action %q for channel %s", in.Action, in.Channel)
	}
	_, err = buildActionArgs(ch, act, in.Params, in.Backend, 0)
	return err
}

func (a *App) handleWatchSave(w http.ResponseWriter, r *http.Request) {
	var in Watch
	if err := readBody(r, &in); err != nil {
		writeErr(w, http.StatusBadRequest, err)
		return
	}
	if err := a.validateWatch(r.Context(), &in); err != nil {
		writeErr(w, http.StatusBadRequest, err)
		return
	}
	if strings.TrimSpace(in.Name) == "" {
		in.Name = in.Channel + " " + in.Action
	}
	saved, err := a.watches.Save(&in)
	if err != nil {
		writeErr(w, http.StatusBadRequest, err)
		return
	}
	writeJSON(w, http.StatusOK, saved)
}

// handleWatchImport creates new watches from an exported JSON backup. Only the
// definition fields are read: ids, run state and the seen ledger are ignored
// so importing never overwrites existing watches or suppresses old items.
func (a *App) handleWatchImport(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Watches []*Watch `json:"watches"`
	}
	if err := readBody(r, &in); err != nil {
		writeErr(w, http.StatusBadRequest, err)
		return
	}
	if len(in.Watches) == 0 {
		writeErr(w, http.StatusBadRequest, errors.New("no watches to import"))
		return
	}
	if len(in.Watches) > 200 {
		writeErr(w, http.StatusBadRequest, errors.New("too many watches in one import (max 200)"))
		return
	}
	imported := 0
	skipped := []string{}
	for i, src := range in.Watches {
		if src == nil {
			continue
		}
		clean := &Watch{
			Name:    strings.TrimSpace(src.Name),
			Channel: src.Channel,
			Action:  src.Action,
			Params:  src.Params,
			Backend: src.Backend,
			DailyAt: src.DailyAt,
			Webhook: src.Webhook,
		}
		label := fmt.Sprintf("#%d %s", i+1, clean.Name)
		if err := a.validateWatch(r.Context(), clean); err != nil {
			skipped = append(skipped, label+": "+err.Error())
			continue
		}
		if clean.Name == "" {
			clean.Name = clean.Channel + " " + clean.Action
		}
		if _, err := a.watches.Save(clean); err != nil {
			skipped = append(skipped, label+": "+err.Error())
			continue
		}
		imported++
	}
	writeJSON(w, http.StatusOK, map[string]any{"imported": imported, "skipped": skipped})
}

// handleWebhookTest sends one sample notification so users can verify their
// Feishu / DingTalk / generic webhook before relying on a scheduled run.
func (a *App) handleWebhookTest(w http.ResponseWriter, r *http.Request) {
	var in struct {
		URL string `json:"url"`
	}
	if err := readBody(r, &in); err != nil {
		writeErr(w, http.StatusBadRequest, err)
		return
	}
	url := strings.TrimSpace(in.URL)
	if !strings.HasPrefix(url, "http://") && !strings.HasPrefix(url, "https://") {
		writeErr(w, http.StatusBadRequest, errors.New("webhook must be an http(s) URL"))
		return
	}
	sample := []Item{{
		Title: "Reach Studio 测试消息",
		URL:   "https://github.com/fangwenhe88/agent-reach-studio",
		Text:  "收到这条消息说明 Webhook 配置成功：以后监控发现新内容，会按这个格式推送给你。",
	}}
	ok, err := sendWebhook(r.Context(), url, "Reach Studio 测试", sample)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]any{"ok": false, "error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusBadGateway, map[string]any{"ok": false, "error": "webhook did not accept the message"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (a *App) handleWatchDelete(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !a.watches.Delete(id) {
		writeErr(w, http.StatusNotFound, errors.New("watch not found"))
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"deleted": id})
}

func (a *App) handleWatchRun(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	wt := a.watches.Get(id)
	if wt == nil {
		writeErr(w, http.StatusNotFound, errors.New("watch not found"))
		return
	}
	job := a.jobs.Start("watch-run", "watch: "+wt.Name, func(ctx context.Context) (any, error) {
		res, err := a.watches.Run(ctx, id, "manual")
		if err != nil {
			return nil, err
		}
		return res, nil
	})
	writeJSON(w, http.StatusAccepted, job)
}

func (a *App) handleWatchRuns(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if a.watches.Get(id) == nil {
		writeErr(w, http.StatusNotFound, errors.New("watch not found"))
		return
	}
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit <= 0 || limit > 100 {
		limit = 20
	}
	runs := a.watches.Runs(id, limit)
	if runs == nil {
		runs = []RunRecord{}
	}
	for i, j := 0, len(runs)-1; i < j; i, j = i+1, j-1 {
		runs[i], runs[j] = runs[j], runs[i]
	}
	writeJSON(w, http.StatusOK, map[string]any{"runs": runs})
}
