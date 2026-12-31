package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"sync"
	"time"
)

// Job is one background CLI invocation tracked for the UI.
type Job struct {
	ID         string     `json:"id"`
	Kind       string     `json:"kind"`
	Label      string     `json:"label"`
	Status     string     `json:"status"` // running | done | error
	Error      string     `json:"error,omitempty"`
	CreatedAt  time.Time  `json:"created_at"`
	FinishedAt *time.Time `json:"finished_at,omitempty"`
	Result     any        `json:"result,omitempty"`
}

// JobManager keeps recent jobs in memory (bounded).
type JobManager struct {
	mu    sync.Mutex
	jobs  map[string]*Job
	order []string
}

func NewJobManager() *JobManager {
	return &JobManager{jobs: make(map[string]*Job)}
}

func randomID(prefix string) string {
	b := make([]byte, 6)
	_, _ = rand.Read(b)
	return prefix + hex.EncodeToString(b)
}

// Start runs fn in the background and records its result on the job.
func (m *JobManager) Start(kind, label string, fn func(ctx context.Context) (any, error)) *Job {
	job := &Job{
		ID:        randomID("j_"),
		Kind:      kind,
		Label:     label,
		Status:    "running",
		CreatedAt: time.Now(),
	}
	m.mu.Lock()
	m.jobs[job.ID] = job
	m.order = append(m.order, job.ID)
	for len(m.order) > 120 {
		old := m.order[0]
		m.order = m.order[1:]
		delete(m.jobs, old)
	}
	m.mu.Unlock()

	go func() {
		defer func() {
			if r := recover(); r != nil {
				m.finish(job.ID, nil, errString("internal error"))
			}
		}()
		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Minute)
		defer cancel()
		res, err := fn(ctx)
		m.finish(job.ID, res, err)
	}()
	return m.snapshot(job.ID)
}

func errString(s string) error { return &simpleError{s: s} }

type simpleError struct{ s string }

func (e *simpleError) Error() string { return e.s }

func (m *JobManager) finish(id string, res any, err error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	j, ok := m.jobs[id]
	if !ok {
		return
	}
	now := time.Now()
	j.FinishedAt = &now
	if err != nil {
		j.Status = "error"
		j.Error = err.Error()
	} else {
		j.Status = "done"
		j.Result = res
	}
}

func (m *JobManager) Get(id string) (*Job, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	j, ok := m.jobs[id]
	if !ok {
		return nil, false
	}
	cp := *j
	return &cp, true
}

func (m *JobManager) snapshot(id string) *Job {
	j, _ := m.Get(id)
	return j
}
