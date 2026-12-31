BINARY  := reach-studio
VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo dev)
LDFLAGS := -s -w -X main.version=$(VERSION)
ESBUILD := node_modules/.bin/esbuild

.PHONY: build build-go web deps test vet run clean snapshot

# Build the frontend, then the Go binary with embedded assets.
build: web build-go

deps:
	npm install --no-audit --no-fund

$(ESBUILD): package.json
	npm install --no-audit --no-fund

# Bundle web/app.ts -> web/dist/app.js (this file is committed so `go install` works).
web: $(ESBUILD)
	$(ESBUILD) web/app.ts --bundle --format=iife --target=es2020 --minify --legal-comments=none --outfile=web/dist/app.js

# Go only (uses whatever is in web/dist/app.js).
build-go:
	go build -trimpath -ldflags "$(LDFLAGS)" -o $(BINARY) .

test:
	go test ./...

vet:
	go vet ./...

run: build
	./$(BINARY) -no-open

clean:
	rm -f $(BINARY)
