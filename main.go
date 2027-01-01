// Reach Studio — a local web console for Agent-Reach.
//
// Reach Studio is an unofficial community project. It does not re-implement
// Agent-Reach: every action shells out to the official `agent-reach` CLI and
// reads the same ~/.agent-reach state, so both stay in sync.
package main

import (
	"context"
	"embed"
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"
)

// version is overridden at build time with -ldflags "-X main.version=v0.3.0".
var version = "0.3.0-dev"

//go:embed web
var webFS embed.FS

func main() {
	var (
		port          = flag.Int("port", 30142, "port to listen on")
		portShort     = flag.Int("p", 0, "port to listen on (shorthand)")
		hostname      = flag.String("hostname", "127.0.0.1", "hostname to bind")
		hostnameShort = flag.String("H", "", "hostname to bind (shorthand)")
		noOpen        = flag.Bool("no-open", false, "do not open the browser automatically")
		reachBin      = flag.String("agent-reach", "", "path to the agent-reach binary (default: found on PATH)")
		dataDirFlag   = flag.String("data-dir", "", "directory for Reach Studio data (default: ~/.reach-studio)")
		showVersion   = flag.Bool("version", false, "print version and exit")
	)
	flag.Parse()

	if *showVersion {
		fmt.Println(version)
		return
	}

	if *portShort > 0 {
		*port = *portShort
	}
	if *hostnameShort != "" {
		*hostname = *hostnameShort
	}
	if v := os.Getenv("REACH_STUDIO_PORT"); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n > 0 {
			*port = n
		}
	}
	if v := os.Getenv("REACH_STUDIO_HOSTNAME"); v != "" && *hostname == "127.0.0.1" {
		*hostname = v
	}
	if os.Getenv("REACH_STUDIO_NO_OPEN") == "1" {
		*noOpen = true
	}
	if *reachBin == "" {
		*reachBin = os.Getenv("AGENT_REACH_BIN")
	}
	if *dataDirFlag == "" {
		*dataDirFlag = os.Getenv("REACH_STUDIO_DATA_DIR")
	}

	app, err := NewApp(version, *reachBin, *dataDirFlag)
	if err != nil {
		log.Fatalf("reach-studio: %v", err)
	}
	defer app.Close()

	addr := net.JoinHostPort(*hostname, strconv.Itoa(*port))
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		log.Fatalf("reach-studio: cannot listen on %s: %v", addr, err)
	}

	displayHost := *hostname
	switch displayHost {
	case "0.0.0.0", "::", "[::]":
		displayHost = "127.0.0.1"
	}
	url := fmt.Sprintf("http://%s", net.JoinHostPort(displayHost, strconv.Itoa(*port)))

	fmt.Printf("\n  Reach Studio %s\n  Local console : %s\n  Agent-Reach   : %s\n  Data          : %s\n\n", version, url, app.reachSummary(), app.dataDir)
	if *hostname != "127.0.0.1" && *hostname != "localhost" && *hostname != "::1" {
		fmt.Printf("  ! Listening on %s — anyone who can reach this address can run Agent-Reach queries.\n    Keep it on a trusted network.\n\n", *hostname)
	}

	if !*noOpen {
		go openBrowser(url)
	}

	srv := &http.Server{Handler: app.routes(), ReadHeaderTimeout: 10 * time.Second}

	go func() {
		if err := srv.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("reach-studio: server error: %v", err)
		}
	}()

	sig := make(chan os.Signal, 1)
	signal.Notify(sig, os.Interrupt, syscall.SIGTERM)
	<-sig

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx)
}

// staticHandler serves the embedded frontend.
func staticHandler() http.Handler {
	sub, err := fs.Sub(webFS, "web")
	if err != nil {
		log.Fatalf("reach-studio: embedded web assets missing: %v", err)
	}
	files := http.FileServer(http.FS(sub))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/api/") {
			http.NotFound(w, r)
			return
		}
		// Never cache the entry point so updates show up immediately.
		if r.URL.Path == "/" || r.URL.Path == "/index.html" {
			w.Header().Set("Cache-Control", "no-store")
		}
		files.ServeHTTP(w, r)
	})
}

func openBrowser(url string) {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "darwin":
		cmd = exec.Command("open", url)
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	if err := cmd.Start(); err != nil {
		log.Printf("could not open browser automatically: %v", err)
	}
}

// openTerminalWithCommand best-effort opens a terminal window running cmdline.
func openTerminalWithCommand(cmdline string) error {
	switch runtime.GOOS {
	case "darwin":
		script := fmt.Sprintf(`tell application "Terminal" to do script %q`, cmdline+"; exit")
		return exec.Command("osascript", "-e", script).Start()
	case "windows":
		return exec.Command("cmd", "/c", "start", "", "cmd", "/k", cmdline).Start()
	default:
		candidates := []string{}
		if t := os.Getenv("TERMINAL"); t != "" {
			candidates = append(candidates, t)
		}
		candidates = append(candidates, "x-terminal-emulator", "gnome-terminal", "konsole", "xfce4-terminal", "alacritty", "kitty", "xterm")
		for _, name := range candidates {
			path, err := exec.LookPath(name)
			if err != nil {
				continue
			}
			base := filepath.Base(path)
			var cmd *exec.Cmd
			switch base {
			case "gnome-terminal":
				cmd = exec.Command(path, "--", "bash", "-lc", cmdline+"; exec bash")
			case "x-terminal-emulator":
				cmd = exec.Command(path, "-e", "bash", "-lc", cmdline+"; exec bash")
			default:
				cmd = exec.Command(path, "-e", "bash", "-lc", cmdline+"; exec bash")
			}
			if err := cmd.Start(); err == nil {
				return nil
			}
		}
		return errors.New("no terminal emulator found")
	}
}
