package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"
)

// ErrReachNotFound is returned when the agent-reach CLI cannot be located.
var ErrReachNotFound = errors.New("agent-reach CLI not found")

// ── Catalog (agent-reach channels) ──────────────────────────────────────────

type ParamSpec struct {
	Name     string `json:"name"`
	Help     string `json:"help"`
	Required bool   `json:"required"`
	Type     string `json:"type"`
	Default  any    `json:"default"`
}

type ActionSpec struct {
	Name      string      `json:"name"`
	Help      string      `json:"help"`
	Usage     string      `json:"usage"`
	Params    []ParamSpec `json:"params"`
	Backends  []string    `json:"backends"`
	PublicWeb any         `json:"public_web"`
}

type LoginSpec struct {
	Via      string `json:"via"`
	LoggedIn *bool  `json:"logged_in"`
	Command  string `json:"command"`
}

type ChannelSpec struct {
	Name        string       `json:"name"`
	Description string       `json:"description"`
	Level       string       `json:"level"`
	Login       *LoginSpec   `json:"login"`
	Actions     []ActionSpec `json:"actions"`
}

type Catalog struct {
	SchemaVersion int            `json:"schema_version"`
	OK            bool           `json:"ok"`
	Commands      map[string]any `json:"commands,omitempty"`
	Channels      []ChannelSpec  `json:"channels"`
}

func (c *Catalog) Channel(name string) *ChannelSpec {
	for i := range c.Channels {
		if c.Channels[i].Name == name {
			return &c.Channels[i]
		}
	}
	return nil
}

func (c *ChannelSpec) Action(name string) *ActionSpec {
	for i := range c.Actions {
		if c.Actions[i].Name == name {
			return &c.Actions[i]
		}
	}
	return nil
}

// ── Doctor (agent-reach doctor) ─────────────────────────────────────────────

type DoctorChannel struct {
	Channel   string   `json:"channel"`
	Level     string   `json:"level"`
	Status    string   `json:"status"`
	Problems  []string `json:"problems"`
	Hint      string   `json:"hint"`
	Regressed bool     `json:"regressed"`
	CheckedAt string   `json:"checked_at,omitempty"`
}

type DoctorResult struct {
	Version           string            `json:"version"`
	Channels          []DoctorChannel   `json:"channels"`
	Tools             []json.RawMessage `json:"tools"`
	CapabilitySummary json.RawMessage   `json:"capability_summary,omitempty"`
}

// ── Envelopes ───────────────────────────────────────────────────────────────

type EnvelopeError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Hint    string `json:"hint"`
}

// Item is one normalized result row from an Agent-Reach action.
type Item struct {
	Title       string          `json:"title"`
	URL         string          `json:"url"`
	Author      string          `json:"author"`
	PublishedAt string          `json:"published_at"`
	Text        string          `json:"text"`
	Raw         json.RawMessage `json:"raw,omitempty"`
}

// Envelope mirrors Agent-Reach's JSON output. Action commands fill
// channel/action/backend/items/meta; management commands fill result.
type Envelope struct {
	SchemaVersion int             `json:"schema_version"`
	OK            bool            `json:"ok"`
	Channel       string          `json:"channel,omitempty"`
	Action        string          `json:"action,omitempty"`
	Backend       string          `json:"backend,omitempty"`
	Items         []Item          `json:"items,omitempty"`
	Meta          json.RawMessage `json:"meta,omitempty"`
	Error         *EnvelopeError  `json:"error,omitempty"`
	Result        json.RawMessage `json:"result,omitempty"`
}

// ── Version info ────────────────────────────────────────────────────────────

type VersionInfo struct {
	Version       string `json:"version"`
	InstallMethod string `json:"install_method"`
}

// ── App-level reach helpers ─────────────────────────────────────────────────

type versionCache struct {
	mu   sync.Mutex
	at   time.Time
	info VersionInfo
	err  error
}

func (a *App) findBinary() string {
	if a.binOverride != "" {
		return a.binOverride
	}
	if p, err := exec.LookPath("agent-reach"); err == nil {
		return p
	}
	home, _ := os.UserHomeDir()
	candidates := []string{
		filepath.Join(home, ".local", "bin", "agent-reach"),
		filepath.Join(home, ".local", "bin", "agent-reach.exe"),
	}
	if runtime.GOOS == "windows" {
		candidates = append(candidates,
			filepath.Join(home, "AppData", "Roaming", "Python", "Scripts", "agent-reach.exe"),
		)
	}
	for _, c := range candidates {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			return c
		}
	}
	return ""
}

func (a *App) reachSummary() string {
	bin := a.findBinary()
	if bin == "" {
		return "not installed"
	}
	return bin
}

// reachEnv builds the environment for agent-reach subprocesses. It inherits
// the current environment and makes sure the binary's directory is on PATH so
// nested tools installed next to it are found.
func (a *App) reachEnv(bin string) []string {
	env := os.Environ()
	dir := filepath.Dir(bin)
	pathKey := "PATH"
	cur := ""
	for _, kv := range env {
		if strings.HasPrefix(kv, pathKey+"=") {
			cur = kv[len(pathKey)+1:]
			break
		}
	}
	if cur != "" {
		for _, part := range filepath.SplitList(cur) {
			if part == dir {
				return env
			}
		}
	}
	for i, kv := range env {
		if strings.HasPrefix(kv, pathKey+"=") {
			env[i] = pathKey + "=" + dir + string(os.PathListSeparator) + cur
			return env
		}
	}
	return append(env, pathKey+"="+dir)
}

// runReach executes the CLI and captures stdout/stderr.
func (a *App) runReach(ctx context.Context, timeout time.Duration, args ...string) (exitCode int, stdout, stderr string, elapsed time.Duration) {
	bin := a.findBinary()
	if bin == "" {
		return -1, "", ErrReachNotFound.Error(), 0
	}
	if timeout <= 0 {
		timeout = 120 * time.Second
	}
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()

	cmd := exec.CommandContext(ctx, bin, args...)
	cmd.Env = a.reachEnv(bin)
	if home, err := os.UserHomeDir(); err == nil {
		cmd.Dir = home
	}
	var outBuf, errBuf bytes.Buffer
	cmd.Stdout = &outBuf
	cmd.Stderr = &errBuf
	start := time.Now()
	err := cmd.Run()
	elapsed = time.Since(start)
	stdout = outBuf.String()
	stderr = errBuf.String()
	exitCode = 0
	if err != nil {
		var ee *exec.ExitError
		if errors.As(err, &ee) {
			exitCode = ee.ExitCode()
		} else if ctx.Err() == context.DeadlineExceeded {
			exitCode = 124
			if stderr == "" {
				stderr = "timed out"
			}
		} else {
			exitCode = -1
			if stderr == "" {
				stderr = err.Error()
			}
		}
	}
	return exitCode, stdout, stderr, elapsed
}

// parseEnvelope extracts the single JSON object printed by agent-reach.
// Agent-Reach guarantees "one JSON object on stdout"; be forgiving about any
// stray log lines by looking for the last line that parses as an object.
func parseEnvelope(stdout string) (*Envelope, error) {
	trimmed := strings.TrimSpace(stdout)
	if trimmed == "" {
		return nil, errors.New("empty output")
	}
	if env, err := decodeEnvelope([]byte(trimmed)); err == nil {
		return env, nil
	}
	// Tolerate warning lines printed before the JSON object.
	if i := strings.Index(trimmed, "{"); i > 0 {
		if env, err := decodeEnvelope([]byte(trimmed[i:])); err == nil {
			return env, nil
		}
	}
	lines := strings.Split(trimmed, "\n")
	for i := len(lines) - 1; i >= 0; i-- {
		line := strings.TrimSpace(lines[i])
		if !strings.HasPrefix(line, "{") {
			continue
		}
		if env, err := decodeEnvelope([]byte(line)); err == nil {
			return env, nil
		}
	}
	return nil, errors.New("output is not a JSON envelope")
}

func decodeEnvelope(data []byte) (*Envelope, error) {
	// The envelope is versioned; reject payloads that are clearly something
	// else (e.g. a list) so we don't hand garbage to the UI.
	var probe map[string]json.RawMessage
	if err := json.Unmarshal(data, &probe); err != nil {
		return nil, err
	}
	if _, ok := probe["ok"]; !ok {
		return nil, errors.New("not an Agent-Reach envelope")
	}
	var env Envelope
	if err := json.Unmarshal(data, &env); err != nil {
		return nil, err
	}
	return &env, nil
}

// reachVersion returns the cached `agent-reach version` result.
func (a *App) reachVersion(ctx context.Context) (VersionInfo, error) {
	a.ver.mu.Lock()
	if !a.ver.at.IsZero() && time.Since(a.ver.at) < 45*time.Second {
		info, err := a.ver.info, a.ver.err
		a.ver.mu.Unlock()
		return info, err
	}
	a.ver.mu.Unlock()

	var info VersionInfo
	var err error
	if a.findBinary() == "" {
		err = ErrReachNotFound
	} else {
		_, stdout, stderr, _ := a.runReach(ctx, 20*time.Second, "version")
		env, perr := parseEnvelope(stdout)
		if perr != nil {
			err = fmt.Errorf("agent-reach version failed: %s", strings.TrimSpace(stderr))
		} else if !env.OK {
			err = errors.New(errMessage(env, "agent-reach version failed"))
		} else if len(env.Result) > 0 {
			if jerr := json.Unmarshal(env.Result, &info); jerr != nil {
				err = jerr
			}
		}
	}

	a.ver.mu.Lock()
	a.ver.at = time.Now()
	a.ver.info = info
	a.ver.err = err
	a.ver.mu.Unlock()
	return info, err
}

func errMessage(env *Envelope, fallback string) string {
	if env != nil && env.Error != nil && env.Error.Message != "" {
		return env.Error.Code + ": " + env.Error.Message
	}
	return fallback
}

// loadCatalog runs `agent-reach channels` (or returns the cached copy).
func (a *App) loadCatalog(ctx context.Context, force bool) (*Catalog, error) {
	a.cat.mu.Lock()
	if !force && a.cat.data != nil && time.Since(a.cat.at) < 10*time.Minute {
		data := a.cat.data
		a.cat.mu.Unlock()
		return data, nil
	}
	a.cat.mu.Unlock()

	if a.findBinary() == "" {
		if cached := readCatalogFile(a.dataDir); cached != nil {
			return cached, nil
		}
		return nil, ErrReachNotFound
	}

	exit, stdout, stderr, _ := a.runReach(ctx, 30*time.Second, "channels")
	var cat *Catalog
	if exit == 0 {
		var direct Catalog
		if err := json.Unmarshal([]byte(strings.TrimSpace(stdout)), &direct); err == nil && len(direct.Channels) > 0 {
			cat = &direct
		}
	}
	if cat == nil {
		if cached := readCatalogFile(a.dataDir); cached != nil {
			return cached, nil
		}
		msg := strings.TrimSpace(stderr)
		if msg == "" {
			msg = strings.TrimSpace(stdout)
		}
		return nil, fmt.Errorf("agent-reach channels failed: %s", truncate(msg, 300))
	}
	if !cat.OK {
		if cached := readCatalogFile(a.dataDir); cached != nil {
			return cached, nil
		}
	}

	_ = writeJSONAtomic(filepath.Join(a.dataDir, "catalog.json"), cat)

	a.cat.mu.Lock()
	a.cat.data = cat
	a.cat.at = time.Now()
	a.cat.mu.Unlock()
	return cat, nil
}

func readCatalogFile(dataDir string) *Catalog {
	var cat Catalog
	if err := readJSONFile(filepath.Join(dataDir, "catalog.json"), &cat); err != nil {
		return nil
	}
	if len(cat.Channels) == 0 {
		return nil
	}
	return &cat
}

// doctor runs `agent-reach doctor` and decodes its result object.
func (a *App) doctor(ctx context.Context) (*DoctorResult, error) {
	if a.findBinary() == "" {
		return nil, ErrReachNotFound
	}
	exit, stdout, stderr, _ := a.runReach(ctx, 40*time.Second, "doctor")
	env, perr := parseEnvelope(stdout)
	if perr != nil {
		if exit == 124 {
			return nil, errors.New("agent-reach doctor timed out")
		}
		msg := strings.TrimSpace(stderr)
		if msg == "" {
			msg = truncate(strings.TrimSpace(stdout), 300)
		}
		return nil, fmt.Errorf("agent-reach doctor failed: %s", msg)
	}
	if !env.OK {
		return nil, errors.New(errMessage(env, "agent-reach doctor failed"))
	}
	var res DoctorResult
	if err := json.Unmarshal(env.Result, &res); err != nil {
		return nil, fmt.Errorf("unexpected doctor output: %w", err)
	}
	return &res, nil
}

// buildActionArgs turns a catalog action + form params into CLI arguments.
func buildActionArgs(ch *ChannelSpec, act *ActionSpec, params map[string]string, backend string, timeoutSec int) ([]string, error) {
	if ch == nil || act == nil {
		return nil, errors.New("unknown channel or action")
	}
	args := []string{ch.Name, act.Name}
	for _, p := range act.Params {
		v := strings.TrimSpace(params[p.Name])
		if p.Required {
			if v == "" {
				return nil, fmt.Errorf("missing required parameter %q", p.Name)
			}
			if strings.HasPrefix(v, "-") {
				return nil, fmt.Errorf("parameter %q cannot start with '-'", p.Name)
			}
			args = append(args, v)
		} else if v != "" {
			if strings.HasPrefix(v, "-") {
				return nil, fmt.Errorf("parameter %q cannot start with '-'", p.Name)
			}
			args = append(args, "--"+p.Name, v)
		}
	}
	if backend != "" {
		valid := false
		for _, b := range act.Backends {
			if b == backend {
				valid = true
				break
			}
		}
		if backend == "public-web" && act.PublicWeb != nil {
			valid = true
		}
		if !valid {
			return nil, fmt.Errorf("backend %q is not available for %s %s", backend, ch.Name, act.Name)
		}
		args = append(args, "--backend", backend)
	}
	if timeoutSec > 0 {
		args = append(args, "--timeout", strconv.Itoa(timeoutSec))
	}
	return args, nil
}

var channelNameRE = regexp.MustCompile(`^[a-z0-9_-]+$`)

func validChannelName(name string) bool { return channelNameRE.MatchString(name) }

func truncate(s string, n int) string {
	if n <= 0 {
		return s
	}
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n]) + "…"
}

// deref helpers for building item keys.
func itemKey(it Item) string {
	if it.URL != "" {
		return "u:" + it.URL
	}
	if it.Title != "" {
		return "t:" + it.Title + "|" + it.Author
	}
	if it.Text != "" {
		r := []rune(it.Text)
		if len(r) > 80 {
			r = r[:80]
		}
		return "x:" + string(r)
	}
	return ""
}
