# publish-to-github.ps1 — One-shot publish of HEC to GitHub as a public template
# Prereqs: git + gh installed, gh auth login completed with access to the target owner

[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"
$RepoOwner = "jrmoraesdasilvaprsima-dotcom"
$RepoName  = "hec-harness-engineering-creator"
$RepoDesc  = "HEC - Harness Engineering Creator: meta-harness with auto-config, model routing, and precision/cost/latency/ROI metrics"
$RepoUrl   = "https://github.com/${RepoOwner}/${RepoName}"

Write-Host "==> Target: $RepoUrl" -ForegroundColor Cyan
Write-Host ""

# 1. Verify prerequisites
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Error "git not installed. Get it from https://git-scm.com/download/win"
    exit 1
}
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Error "gh not installed. Get it from https://cli.github.com/"
    exit 1
}

# Check gh auth
$ghStatus = gh auth status 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Error "gh not authenticated. Run: gh auth login"
    exit 1
}

# 2. Init local repo (idempotent)
if (-not (Test-Path -LiteralPath ".git")) {
    Write-Host "==> git init" -ForegroundColor Cyan
    git init -b main | Out-Null
} else {
    Write-Host "==> .git already exists, skipping init" -ForegroundColor Yellow
}

# 3. Stage and commit
git add -A
$stagedCount = (git diff --cached --name-only | Measure-Object).Count

if ($stagedCount -gt 0) {
    Write-Host "==> git commit" -ForegroundColor Cyan
    git commit -m @"
feat: initial open-source release

HEC - Harness Engineering Creator
- Meta-harness for creating other harnesses
- Smart model routing (5 categories: reasoning, code, creative, simple, analysis)
- Static HTML dashboard with precision/cost/latency/ROI metrics
- Auto-adjust weights based on real usage data
- 9 specialized skills + 3 sub-agents + safety hooks
- 93 tests passing
"@
} else {
    Write-Host "==> No changes to commit (working tree clean or all committed)" -ForegroundColor Yellow
}

# 4. Create remote repo
$repoExists = $false
try {
    $null = gh repo view "$RepoOwner/$RepoName" 2>&1
    $repoExists = $LASTEXITCODE -eq 0
} catch {
    $repoExists = $false
}
if ($repoExists) {
    Write-Host "==> Remote repo $RepoOwner/$RepoName already exists. Skipping create." -ForegroundColor Yellow
} else {
    Write-Host "==> gh repo create $RepoOwner/$RepoName --public" -ForegroundColor Cyan
    gh repo create "$RepoOwner/$RepoName" --public --description $RepoDesc --source=. --remote=origin
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Failed to create remote repo"
        exit 1
    }
}

# 5. Push
Write-Host "==> git push -u origin main" -ForegroundColor Cyan
git push -u origin main
if ($LASTEXITCODE -ne 0) {
    Write-Error "git push failed"
    exit 1
}

# 6. Enable template flag
Write-Host "==> Enabling template flag" -ForegroundColor Cyan
$helpOutput = gh repo edit --help 2>&1 | Out-String
if ($helpOutput -match "enable-template|--template") {
    gh repo edit "$RepoOwner/$RepoName" --enable-template
} else {
    # Fallback: REST API
    gh api -X PATCH "repos/$RepoOwner/$RepoName" -f is_template=$true | Out-Null
}

# 7. Summary
Write-Host ""
Write-Host "==> Done. Repo published at: $RepoUrl" -ForegroundColor Green
Write-Host ""
Write-Host "==> To verify it works as a template, run:" -ForegroundColor Cyan
Write-Host "    gh repo create test-from-template --template $RepoOwner/$RepoName --clone"
Write-Host ""
Write-Host "==> After the test, delete the test repo:" -ForegroundColor Cyan
Write-Host "    gh repo delete test-from-template --confirm"
