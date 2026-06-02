#!/usr/bin/env bash
# adopt.sh — Installs HEC harness in an existing project (Linux/macOS/WSL)
# Usage: ./adopt.sh [target-dir]
# Default target-dir: current directory

set -euo pipefail

REPO_URL="https://github.com/jrmoraesdasilvaprsima-dotcom/hec-harness-engineering-creator"
TARGET_DIR="${1:-.}"

echo "==> Adopting HEC from $REPO_URL into $TARGET_DIR"

if [ ! -d "$TARGET_DIR" ]; then
  echo "Error: target directory '$TARGET_DIR' does not exist." >&2
  exit 1
fi

cd "$TARGET_DIR"

# Clone HEC into a temp dir, copy structure, preserve existing files
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

git clone --depth 1 "$REPO_URL" "$TMP_DIR/hec" >/dev/null 2>&1 || {
  echo "Error: failed to clone $REPO_URL" >&2
  exit 1
}

# Copy only the harness structure, never overwrite existing files
for path in .claude CLAUDE.md AGENTS.md .opencode cli.js package.json lib test scripts config dashboard harness; do
  if [ -e "$TMP_DIR/hec/$path" ] && [ ! -e "$TARGET_DIR/$path" ]; then
    cp -R "$TMP_DIR/hec/$path" "$TARGET_DIR/$path"
    echo "  + copied $path"
  else
    echo "  - skipped $path (already exists)"
  fi
done

echo "==> Done. Next steps:"
echo "    1. Review the copied files"
echo "    2. Commit: git add -A && git commit -m 'chore: adopt HEC harness'"
echo "    3. Open in your agent and start working"
