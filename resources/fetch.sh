#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# fetch.sh — populate resources/ for COPY into the pentest-sandbox image.
#
# Run ONCE (or to refresh). Downloads the heavy, static resources so the image
# build doesn't re-download them every time (mirrors how Burp is vendored):
#   * SecLists (full)               -> resources/seclists.tar.gz
#   * trusted DNS resolvers          -> resources/resolvers.txt
#   * Go/Rust release single-binaries -> resources/bin/<tool>
#
# These artefacts are gitignored; THIS script is committed (it's the recipe).
# Tool versions are NOT pinned — each binary is resolved from its GitHub
# "latest" release, so re-running refreshes to current versions.
#
# Requirements: bash, curl, tar, unzip.  (Linux/macOS/WSL/Git-Bash.)
# Windows users: use fetch.ps1 instead.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN="$DIR/bin"
mkdir -p "$BIN"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

note() { printf '\033[1;34m[*]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[!]\033[0m %s\n' "$*" >&2; }

# Optional GitHub token avoids the 60 req/h unauthenticated API rate limit.
GH_HDR=()
[ -n "${GITHUB_TOKEN:-}" ] && GH_HDR=(-H "Authorization: Bearer $GITHUB_TOKEN")

# ── SecLists (full, ~1 GB) ────────────────────────────────────────────────────
if [ -f "$DIR/seclists.tar.gz" ]; then
    note "SecLists already present (delete resources/seclists.tar.gz to refresh)."
else
    note "Downloading SecLists (full, ~1 GB)…"
    curl -fL --retry 3 -o "$DIR/seclists.tar.gz" \
        https://github.com/danielmiessler/SecLists/archive/refs/heads/master.tar.gz
fi

# ── Trusted DNS resolvers ─────────────────────────────────────────────────────
note "Downloading trusted DNS resolvers…"
curl -fL --retry 3 -o "$DIR/resolvers.txt" \
    https://raw.githubusercontent.com/trickest/resolvers/main/resolvers.txt

# ── ysoserial (Java deserialization gadget chains — uberjar) ──────────────────
note "Downloading ysoserial (uberjar)…"
curl -fL --retry 3 -o "$DIR/ysoserial-all.jar" \
    https://github.com/frohoff/ysoserial/releases/latest/download/ysoserial-all.jar

# ── GitHub release single-binaries (linux/amd64) ──────────────────────────────
# gh_bin <owner/repo> <out-name> <asset-name-regex>
gh_bin() {
    local repo="$1" name="$2" rx="$3"
    note "Fetching ${name} (latest from ${repo})…"
    local api="https://api.github.com/repos/${repo}" json url
    # Prefer the marked 'latest' release; fall back to the releases list for
    # repos that don't mark one (404 on /releases/latest).
    json="$(curl -fsSL "${GH_HDR[@]}" "${api}/releases/latest" 2>/dev/null || true)"
    printf '%s' "$json" | grep -q browser_download_url || \
        json="$(curl -fsSL "${GH_HDR[@]}" "${api}/releases" 2>/dev/null || true)"
    url="$(printf '%s' "$json" | grep -oE '"browser_download_url": *"[^"]+"' | cut -d'"' -f4 \
            | grep -Ei "$rx" | head -1 || true)"
    if [ -z "$url" ]; then
        warn "  no linux/amd64 asset matching /${rx}/ for ${repo} — skipping ${name}."
        return 0
    fi
    local f="$TMP/$(basename "$url")"
    curl -fL --retry 3 -o "$f" "$url"
    local x="$TMP/x_${name}"; mkdir -p "$x"
    case "$f" in
        *.zip)              unzip -oq "$f" -d "$x" ;;
        *.tar.gz|*.tgz)     tar -xzf "$f" -C "$x" ;;
        *)                  cp "$f" "$x/$name" ;;          # raw binary asset
    esac
    # Locate the binary: prefer exact name, else first executable, else first file.
    local bin
    bin="$(find "$x" -type f -name "$name" | head -1)"
    [ -z "$bin" ] && bin="$(find "$x" -type f -perm -u+x | head -1)"
    [ -z "$bin" ] && bin="$(find "$x" -type f | head -1)"
    if [ -z "$bin" ]; then warn "  could not locate ${name} binary in archive."; return 0; fi
    cp "$bin" "$BIN/$name"
    chmod +x "$BIN/$name"
    note "  -> bin/${name}"
}

# Patterns are matched case-insensitively against the asset URL. Accept both the
# ProjectDiscovery (`linux_amd64`) and goreleaser (`Linux_x86_64`) conventions.
gh_bin projectdiscovery/dnsx        dnsx        'linux[_-]amd64\.zip$'
gh_bin projectdiscovery/subfinder   subfinder   'linux[_-]amd64\.zip$'
gh_bin projectdiscovery/naabu       naabu       'linux[_-]amd64\.zip$'
gh_bin projectdiscovery/interactsh  interactsh-client 'interactsh-client.*linux[_-]amd64\.zip$'
gh_bin lc/gau                       gau         'linux[_-](amd64|x86_64)\.tar\.gz$'
gh_bin hahwul/dalfox                dalfox      'linux[_-](amd64|x86_64)\.tar\.gz$'
gh_bin PentestPad/subzy             subzy       'linux[_-](amd64|x86_64)\.tar\.gz$'
gh_bin sensepost/gowitness          gowitness   'linux[_-]amd64$'
gh_bin epi052/feroxbuster           feroxbuster 'x86_64-linux-feroxbuster\.tar\.gz$'
gh_bin trufflesecurity/trufflehog   trufflehog  'linux[_-](amd64|x86_64)\.tar\.gz$'

note "Done. resources/ is populated:"
ls -lh "$DIR" | sed 's/^/    /'
ls -lh "$BIN" | sed 's/^/    /'
note "Next:  docker build -t pentest-sandbox ."
