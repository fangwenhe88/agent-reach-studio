package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"
)

// writeFakeReachAPI creates a tiny shell script that mimics the agent-reach CLI
// for API-level tests.
func writeFakeReachAPI(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	bin := filepath.Join(dir, "agent-reach")
	script := `#!/bin/sh
case "$1" in
  version) echo '{"schema_version":1,"ok":true,"action":"version","result":{"version":"9.9.9","install_method":"uv"},"error":null}' ;;
  channels) echo '{"schema_version":1,"ok":true,"channels":[{"name":"demo","description":"演示渠道","level":"default","login":null,"actions":[{"name":"search","help":"搜索","usage":"agent-reach demo search <query>","params":[{"name":"query","help":"关键词","required":true,"type":"str","default":null}],"backends":["public"],"public_web":[]}]}]}' ;;
  doctor) echo '{"schema_version":1,"ok":true,"action":"doctor","result":{"version":"9.9.9","channels":[{"channel":"demo","level":"default","status":"ready","problems":[],"hint":"","regressed":false}],"tools":[]},"error":null}' ;;
  check) echo '{"schema_version":1,"ok":true,"action":"check","result":{"channel":"demo","status":"ready"},"error":null}' ;;
  *) echo '{"schema_version":1,"ok":true,"channel":"demo","action":"search","backend":"public","items":[{"title":"结果","url":"https://example.com","author":"","published_at":"","text":"hello"}],"meta":{"elapsed_ms":3},"error":null}' ;;
esac
`
	if err := os.WriteFile(bin, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	return bin
}

func newTestServer(t *testing.T) (*httptest.Server, *App) {
	t.Helper()
	app, err := NewApp("test-version", writeFakeReachAPI(t), t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(app.Close)
	return httptest.NewServer(app.routes()), app
}

func doJSON(t *testing.T, method, url string, in any, out any) int {
	t.Helper()
	var body *bytes.Reader
	if in != nil {
		b, err := json.Marshal(in)
		if err != nil {
			t.Fatal(err)
		}
		body = bytes.NewReader(b)
	} else {
		body = bytes.NewReader(nil)
	}
	req, err := http.NewRequest(method, url, body)
	if err != nil {
		t.Fatal(err)
	}
	if in != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if out != nil {
		_ = json.NewDecoder(resp.Body).Decode(out)
	}
	return resp.StatusCode
}

type apiJob struct {
	ID     string          `json:"id"`
	Status string          `json:"status"`
	Error  string          `json:"error"`
	Result json.RawMessage `json:"result"`
}

func waitJob(t *testing.T, base, id string) apiJob {
	t.Helper()
	deadline := time.Now().Add(8 * time.Second)
	for time.Now().Before(deadline) {
		var j apiJob
		if code := doJSON(t, "GET", base+"/api/jobs/"+id, nil, &j); code != 200 {
			t.Fatalf("GET job status = %d", code)
		}
		if j.Status != "running" {
			return j
		}
		time.Sleep(40 * time.Millisecond)
	}
	t.Fatalf("job %s did not finish in time", id)
	return apiJob{}
}

func TestAPIFlow(t *testing.T) {
	srv, _ := newTestServer(t)
	defer srv.Close()

	// overview
	var ov overviewResponse
	if code := doJSON(t, "GET", srv.URL+"/api/overview", nil, &ov); code != 200 {
		t.Fatalf("overview status = %d", code)
	}
	if !ov.Reach.Found || ov.Reach.Version != "9.9.9" || ov.Studio.Version != "test-version" {
		t.Fatalf("unexpected overview: %+v", ov)
	}
	if ov.Doctor == nil || len(ov.Doctor.Channels) != 1 || ov.Doctor.Channels[0].Status != "ready" {
		t.Fatalf("unexpected doctor in overview: %+v", ov.Doctor)
	}

	// catalog
	var cat Catalog
	if code := doJSON(t, "GET", srv.URL+"/api/catalog", nil, &cat); code != 200 {
		t.Fatalf("catalog status = %d", code)
	}
	if cat.Channel("demo") == nil {
		t.Fatalf("catalog missing demo channel: %+v", cat)
	}

	// run -> job -> result
	var job apiJob
	if code := doJSON(t, "POST", srv.URL+"/api/run", map[string]any{
		"channel": "demo", "action": "search", "params": map[string]string{"query": "abc"},
	}, &job); code != 202 {
		t.Fatalf("run status = %d", code)
	}
	done := waitJob(t, srv.URL, job.ID)
	var runRes CLIResult
	_ = json.Unmarshal(done.Result, &runRes)
	if done.Status != "done" || runRes.Envelope == nil || !runRes.Envelope.OK || len(runRes.Envelope.Items) != 1 {
		t.Fatalf("unexpected run job: %+v (result %s)", done, done.Result)
	}

	// missing required param is rejected synchronously
	var errResp map[string]string
	if code := doJSON(t, "POST", srv.URL+"/api/run", map[string]any{
		"channel": "demo", "action": "search", "params": map[string]string{},
	}, &errResp); code != 400 {
		t.Fatalf("missing param status = %d, want 400", code)
	}
	if code := doJSON(t, "POST", srv.URL+"/api/check", map[string]string{"channel": "../bad"}, &errResp); code != 400 {
		t.Fatalf("invalid channel status = %d, want 400", code)
	}

	// history has the run
	var hist struct {
		Records []HistoryRecord `json:"records"`
	}
	if code := doJSON(t, "GET", srv.URL+"/api/history?limit=5", nil, &hist); code != 200 || len(hist.Records) != 1 {
		t.Fatalf("history status = %d, records = %+v", code, hist.Records)
	}
	if hist.Records[0].Channel != "demo" || hist.Records[0].Count != 1 {
		t.Fatalf("unexpected history record: %+v", hist.Records[0])
	}

	// watches: create, list, run, runs, delete
	var w Watch
	if code := doJSON(t, "POST", srv.URL+"/api/watches", map[string]any{
		"name": "demo watch", "channel": "demo", "action": "search",
		"params": map[string]string{"query": "abc"}, "daily_at": "09:00",
	}, &w); code != 200 || w.ID == "" {
		t.Fatalf("create watch status = %d, watch = %+v", code, w)
	}
	var list struct {
		Watches []*Watch `json:"watches"`
	}
	if code := doJSON(t, "GET", srv.URL+"/api/watches", nil, &list); code != 200 || len(list.Watches) != 1 {
		t.Fatalf("list watches status = %d, watches = %+v", code, list.Watches)
	}
	if code := doJSON(t, "POST", srv.URL+"/api/watches/"+w.ID+"/run", map[string]any{}, &job); code != 202 {
		t.Fatalf("watch run status = %d", code)
	}
	wdone := waitJob(t, srv.URL, job.ID)
	var watchRes WatchRunResult
	_ = json.Unmarshal(wdone.Result, &watchRes)
	if wdone.Status != "done" || !watchRes.OK || watchRes.Count != 1 || watchRes.NewCount != 1 {
		t.Fatalf("unexpected watch run job: %+v (result %s)", wdone, wdone.Result)
	}
	var runs struct {
		Runs []RunRecord `json:"runs"`
	}
	if code := doJSON(t, "GET", srv.URL+"/api/watches/"+w.ID+"/runs", nil, &runs); code != 200 || len(runs.Runs) != 1 || runs.Runs[0].NewCount != 1 {
		t.Fatalf("runs status = %d, runs = %+v", code, runs.Runs)
	}
	if code := doJSON(t, "DELETE", srv.URL+"/api/watches/"+w.ID, nil, nil); code != 200 {
		t.Fatalf("delete watch status = %d", code)
	}
	if code := doJSON(t, "GET", srv.URL+"/api/watches", nil, &list); code != 200 || len(list.Watches) != 0 {
		t.Fatalf("watches after delete = %+v", list.Watches)
	}

	// security headers are present
	resp, err := http.Get(srv.URL + "/api/health")
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.Header.Get("X-Content-Type-Options") != "nosniff" || resp.Header.Get("Content-Security-Policy") == "" {
		t.Fatalf("missing security headers: %v", resp.Header)
	}
}

func TestWatchImport(t *testing.T) {
	srv, _ := newTestServer(t)
	defer srv.Close()

	var res struct {
		Imported int      `json:"imported"`
		Skipped  []string `json:"skipped"`
	}
	code := doJSON(t, "POST", srv.URL+"/api/watches/import", map[string]any{"watches": []map[string]any{
		{"id": "w_old", "name": "雷达", "channel": "demo", "action": "search", "params": map[string]string{"query": "ai"}, "daily_at": "08:30", "webhook": "https://example.com/hook", "seen": []string{"https://example.com/old"}, "last_count": 9},
		{"name": "bad channel", "channel": "nope", "action": "search"},
		{"name": "bad time", "channel": "demo", "action": "search", "params": map[string]string{"query": "x"}, "daily_at": "25:00"},
		{"name": "missing param", "channel": "demo", "action": "search", "params": map[string]string{}},
	}}, &res)
	if code != 200 || res.Imported != 1 || len(res.Skipped) != 3 {
		t.Fatalf("import status = %d, res = %+v", code, res)
	}

	var list struct {
		Watches []*Watch `json:"watches"`
	}
	if code := doJSON(t, "GET", srv.URL+"/api/watches", nil, &list); code != 200 || len(list.Watches) != 1 {
		t.Fatalf("list status = %d, watches = %+v", code, list.Watches)
	}
	w := list.Watches[0]
	if w.ID == "w_old" || w.ID == "" || w.Name != "雷达" || w.DailyAt != "08:30" || w.Webhook != "https://example.com/hook" {
		t.Fatalf("imported watch not re-created cleanly: %+v", w)
	}
	if len(w.Seen) != 0 || w.LastCount != 0 || w.LastRunAt != nil {
		t.Fatalf("imported watch leaked run state: %+v", w)
	}

	if code := doJSON(t, "POST", srv.URL+"/api/watches/import", map[string]any{"watches": []any{}}, nil); code != 400 {
		t.Fatalf("empty import status = %d, want 400", code)
	}
}

func TestWebhookTestEndpoint(t *testing.T) {
	srv, _ := newTestServer(t)
	defer srv.Close()

	got := make(chan map[string]any, 1)
	hook := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		_ = json.NewDecoder(r.Body).Decode(&body)
		got <- body
		w.WriteHeader(http.StatusOK)
	}))
	defer hook.Close()

	var okResp struct {
		OK    bool   `json:"ok"`
		Error string `json:"error"`
	}
	if code := doJSON(t, "POST", srv.URL+"/api/webhook/test", map[string]string{"url": hook.URL}, &okResp); code != 200 || !okResp.OK {
		t.Fatalf("webhook test status = %d, resp = %+v", code, okResp)
	}
	select {
	case body := <-got:
		items, _ := body["items"].([]any)
		if len(items) != 1 || body["title"] != "Reach Studio 测试" {
			t.Fatalf("unexpected generic webhook payload: %+v", body)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("webhook receiver did not get the test message")
	}

	if code := doJSON(t, "POST", srv.URL+"/api/webhook/test", map[string]string{"url": "ftp://example.com/x"}, &okResp); code != 400 {
		t.Fatalf("bad scheme status = %d, want 400", code)
	}
	if code := doJSON(t, "POST", srv.URL+"/api/webhook/test", map[string]string{"url": "http://127.0.0.1:1/nope"}, &okResp); code != 502 || okResp.OK {
		t.Fatalf("unreachable webhook status = %d, resp = %+v", code, okResp)
	}
}

func TestWatchMultiWebhook(t *testing.T) {
	srv, _ := newTestServer(t)
	defer srv.Close()

	var mu sync.Mutex
	hits := map[string]int{}
	hookA := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		hits["a"]++
		mu.Unlock()
		w.WriteHeader(http.StatusOK)
	}))
	defer hookA.Close()
	hookB := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		hits["b"]++
		mu.Unlock()
		w.WriteHeader(http.StatusOK)
	}))
	defer hookB.Close()

	// Invalid line is rejected.
	if code := doJSON(t, "POST", srv.URL+"/api/watches", map[string]any{
		"name": "bad hooks", "channel": "demo", "action": "search", "params": map[string]string{"query": "ai"},
		"webhook": hookA.URL + "\nftp://nope",
	}, nil); code != 400 {
		t.Fatalf("invalid second webhook status = %d, want 400", code)
	}

	// Two URLs on separate lines are stored (normalised) and both get notified.
	if code := doJSON(t, "POST", srv.URL+"/api/watches", map[string]any{
		"name": "双通道", "channel": "demo", "action": "search", "params": map[string]string{"query": "ai"},
		"webhook": "  " + hookA.URL + " \n\n" + hookB.URL + "  ",
	}, nil); code != 200 {
		t.Fatalf("save multi-webhook watch status = %d", code)
	}
	var list struct {
		Watches []*Watch `json:"watches"`
	}
	doJSON(t, "GET", srv.URL+"/api/watches", nil, &list)
	if len(list.Watches) != 1 || list.Watches[0].Webhook != hookA.URL+"\n"+hookB.URL {
		t.Fatalf("stored webhook = %+v", list.Watches)
	}
	var job apiJob
	if code := doJSON(t, "POST", srv.URL+"/api/watches/"+list.Watches[0].ID+"/run", nil, &job); code != 202 {
		t.Fatalf("run status = %d", code)
	}
	done := waitJob(t, srv.URL, job.ID)
	if done.Status != "done" {
		t.Fatalf("run job = %+v", done)
	}
	var res WatchRunResult
	if err := json.Unmarshal(done.Result, &res); err != nil {
		t.Fatal(err)
	}
	if !res.OK || len(res.NewItems) != 1 || !res.Notified || res.NotifyErr != "" {
		t.Fatalf("run result = %+v", res)
	}
	mu.Lock()
	defer mu.Unlock()
	if hits["a"] != 1 || hits["b"] != 1 {
		t.Fatalf("webhook hits = %v, want one each", hits)
	}
}
