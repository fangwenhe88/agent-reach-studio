#!/bin/sh
# Install reach-studio from GitHub releases.
#
#   curl -fsSL https://raw.githubusercontent.com/fangwenhe88/agent-reach-studio/main/scripts/install.sh | sh
#
# Optional environment variables:
#   REACH_STUDIO_VERSION=v0.1.0           Install a specific version (default: latest)
#   REACH_STUDIO_INSTALL_DIR=~/.local/bin Where to put the binary
set -eu

REPO="fangwenhe88/agent-reach-studio"
BIN="reach-studio"
INSTALL_DIR="${REACH_STUDIO_INSTALL_DIR:-$HOME/.local/bin}"

say() { printf '%s\n' "$*"; }
err() { printf 'error: %s\n' "$*" >&2; exit 1; }

command -v curl >/dev/null 2>&1 || err "curl is required"
command -v tar >/dev/null 2>&1 || err "tar is required"

# ── detect platform ──────────────────────────────────────────────────────────
os="$(uname -s)"
case "$os" in
  Linux) os="linux" ;;
  Darwin) os="darwin" ;;
  MINGW*|MSYS*|CYGWIN*) os="windows" ;;
  *) err "unsupported operating system: $os" ;;
esac

arch="$(uname -m)"
case "$arch" in
  x86_64|amd64) arch="amd64" ;;
  arm64|aarch64) arch="arm64" ;;
  *) err "unsupported architecture: $arch" ;;
esac

# ── resolve version ──────────────────────────────────────────────────────────
version="${REACH_STUDIO_VERSION:-}"
if [ -z "$version" ]; then
  version="$(curl -fsSL "https://api.github.com/repos/$REPO/releases/latest" \
    | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1)"
  [ -n "$version" ] || err "could not determine the latest release; set REACH_STUDIO_VERSION=vX.Y.Z"
fi

# Archive names follow GoReleaser: reach-studio_<version>_<os>_<arch>.<ext>
vnum="${version#v}"
if [ "$os" = "windows" ]; then
  ext="zip"
else
  ext="tar.gz"
fi
archive="${BIN}_${vnum}_${os}_${arch}.${ext}"
url="https://github.com/$REPO/releases/download/$version/$archive"

say "Installing $BIN $version ($os/$arch)"
say "  from $url"

tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT INT TERM

curl -fsSL "$url" -o "$tmpdir/$archive" || err "download failed: $url"

case "$ext" in
  tar.gz)
    tar -xzf "$tmpdir/$archive" -C "$tmpdir"
    ;;
  zip)
    command -v unzip >/dev/null 2>&1 || err "unzip is required for Windows archives under this shell"
    unzip -q "$tmpdir/$archive" -d "$tmpdir"
    ;;
esac

src="$tmpdir/$BIN"
[ -f "$src" ] || [ -f "$src.exe" ] || src="$tmpdir/$BIN.exe"
[ -f "$src" ] || err "binary not found in archive $archive"

mkdir -p "$INSTALL_DIR"
target="$INSTALL_DIR/$(basename "$src")"
if [ -w "$INSTALL_DIR" ]; then
  install -m 0755 "$src" "$target" 2>/dev/null || { cp "$src" "$target" && chmod +x "$target"; }
else
  say "  $INSTALL_DIR is not writable, trying sudo"
  sudo install -m 0755 "$src" "$target"
fi

say ""
say "Installed to $target"
if "$target" -version >/dev/null 2>&1; then
  say "Version: $("$target" -version)"
fi

case ":$PATH:" in
  *":$INSTALL_DIR:"*) ;;
  *)
    say ""
    say "Note: $INSTALL_DIR is not on your PATH yet. Add this to your shell profile:"
    say "  export PATH=\"$INSTALL_DIR:\$PATH\""
    ;;
esac

say ""
say "Next steps:"
say "  1. Make sure Agent-Reach is installed: agent-reach --version"
say "  2. Run: reach-studio"
