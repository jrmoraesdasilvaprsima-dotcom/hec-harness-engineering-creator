#!/usr/bin/env bash
# publish-to-github.sh — One-shot publish of HEC to GitHub as a public template
# Prereqs: git + gh installed, `gh auth login` completed with access to the target owner

set -euo pipefail

REPO_OWNER="jrmoraesdasilvaprsima-dotcom"
REPO_NAME="hec-harness-engineering-creator"
REPO_DESC="HEC - Harness Engineering Creator: meta-harness with auto-config, model routing, and precision/cost/latency/ROI metrics"
REPO_URL="https://github.com/${REPO_OWNER}/${REPO_NAME}"

echo "==> Target: $REPO_URL"
echo

# 1. Verify prerequisites
command -v git >/dev/null 2>&1 || { echo "Error: git not installed. Install from https://git-scm.com/" >&2; exit 1; }
command -v gh  >/dev/null 2>&1 || { echo "Error: gh not installed. Install from https://cli.github.com/"  >&2; exit 1; }

gh auth status >/dev/null 2>&1 || { echo "Error: gh not authenticated. Run: gh auth login" >&2; exit 1; }

# 2. Init local repo (idempotent)
if [ ! -d .git ]; then
  echo "==> git init"
  git init -b main
else
  echo "==> .git already exists, skipping init"
fi

# 3. Stage and commit (only if there are staged changes)
git add -A

if git diff --cached --quiet; then
  echo "==> No changes to commit (working tree clean or all committed)"
else
  echo "==> git commit"
  git commit -m "feat: initial open-source release

HEC - Harness Engineering Creator
- Meta-harness for creating other harnesses
- Smart model routing (5 categories: reasoning, code, creative, simple, analysis)
- Static HTML dashboard with precision/cost/latency/ROI metrics
- Auto-adjust weights based on real usage data
- 9 specialized skills + 3 sub-agents + safety hooks
- 93 tests passing"
fi

# 4. Create remote repo (public, with template flag via --template if available)
if gh repo view "$REPO_OWNER/$REPO_NAME" >/dev/null 2>&1; then
  echo "==> Remote repo $REPO_OWNER/$REPO_NAME already exists. Skipping create."
else
  echo "==> gh repo create $REPO_OWNER/$REPO_NAME --public"
  gh repo create "$REPO_OWNER/$REPO_NAME" --public --description "$REPO_DESC" --source=. --remote=origin
fi

# 5. Push
echo "==> git push -u origin main"
git push -u origin main

# 6. Enable template flag
echo "==> gh repo edit ... --enable-template (or --template)"
# Newer gh: --template / --enable-template
if gh repo edit --help 2>&1 | grep -q "enable-template\|--template"; then
  gh repo edit "$REPO_OWNER/$REPO_NAME" --enable-template || true
else
  # Fallback: use REST API
  gh api -X PATCH "repos/$REPO_OWNER/$REPO_NAME" -f is_template=true >/dev/null
fi

# 7. Summary
echo
echo "==> Done. Repo published at: $REPO_URL"
echo
echo "==> To verify it works as a template, run:"
echo "    gh repo create test-from-template --template $REPO_OWNER/$REPO_NAME --clone"
echo
echo "==> After the test, delete the test repo:"
echo "    gh repo delete test-from-template --confirm"
