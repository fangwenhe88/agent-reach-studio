package main

import (
	"bufio"
	"encoding/json"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// App holds shared server state.
type App struct {
	version     string
	binOverride string
	dataDir     string
	startedAt   time.Time

	ver versionCache

	cat struct {
		mu   sync.Mutex
		at   time.Time
		data *Catalog
	}

	jobs    *JobManager
	watches *WatchManager
	history *History
}

// NewApp constructs the app and its data directory.
func NewApp(version, binOverride, dataDir string) (*App, error) {
	if dataDir == "" {
		home, err := os.UserHomeDir()
		if err != nil {
			return nil, err
		}
		dataDir = filepath.Join(home, ".reach-studio")
	}
	if err := os.MkdirAll(dataDir, 0o700); err != nil {
		return nil, err
	}
	if err := os.MkdirAll(filepath.Join(dataDir, "runs"), 0o700); err != nil {
		return nil, err
	}
	a := &App{
		version:     version,
		binOverride: binOverride,
		dataDir:     dataDir,
		startedAt:   time.Now(),
	}
	a.jobs = NewJobManager()
	a.history = NewHistory(filepath.Join(dataDir, "history.jsonl"))
	a.watches = NewWatchManager(a)
	a.watches.StartScheduler()
	return a, nil
}

func (a *App) Close() {
	if a.watches != nil {
		a.watches.Stop()
	}
}

// ── small file helpers ──────────────────────────────────────────────────────

func writeJSONAtomic(path string, v any) error {
	data, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return err
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, data, 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, path)
}

func readJSONFile(path string, v any) error {
	data, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	return json.Unmarshal(data, v)
}

func appendJSONL(path string, v any) error {
	data, err := json.Marshal(v)
	if err != nil {
		return err
	}
	f, err := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	defer f.Close()
	_, err = f.Write(append(data, '\n'))
	return err
}

func readJSONLLast[T any](path string, limit int) []T {
	f, err := os.Open(path)
	if err != nil {
		return nil
	}
	defer f.Close()

	var all []T
	sc := bufio.NewScanner(f)
	sc.Buffer(make([]byte, 0, 64*1024), 4*1024*1024)
	for sc.Scan() {
		line := sc.Bytes()
		if len(line) == 0 {
			continue
		}
		var v T
		if err := json.Unmarshal(line, &v); err == nil {
			all = append(all, v)
		}
	}
	if limit > 0 && len(all) > limit {
		all = all[len(all)-limit:]
	}
	return all
}

// ── explore history ─────────────────────────────────────────────────────────

// HistoryRecord is one completed action run from the Explore view.
type HistoryRecord struct {
	At        time.Time         `json:"at"`
	Channel   string            `json:"channel"`
	Action    string            `json:"action"`
	Params    map[string]string `json:"params,omitempty"`
	OK        bool              `json:"ok"`
	Count     int               `json:"count"`
	ElapsedMs int64             `json:"elapsed_ms"`
	Backend   string            `json:"backend,omitempty"`
	Error     *EnvelopeError    `json:"error,omitempty"`
	Items     []Item            `json:"items,omitempty"`
}

type History struct {
	path string
}

func NewHistory(path string) *History { return &History{path: path} }

func (h *History) Append(rec HistoryRecord) {
	// Keep a bounded in-app view; trim file when it grows beyond 8 MiB.
	_ = appendJSONL(h.path, rec)
	if st, err := os.Stat(h.path); err == nil && st.Size() > 8*1024*1024 {
		records := readJSONLLast[HistoryRecord](h.path, 200)
		f, err := os.OpenFile(h.path, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o600)
		if err == nil {
			for _, r := range records {
				if data, e := json.Marshal(r); e == nil {
					_, _ = f.Write(append(data, '\n'))
				}
			}
			_ = f.Close()
		}
	}
}

func (h *History) List(limit int) []HistoryRecord {
	return readJSONLLast[HistoryRecord](h.path, limit)
}
