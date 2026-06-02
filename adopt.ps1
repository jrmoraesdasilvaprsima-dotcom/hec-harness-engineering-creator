# adopt.ps1 — Installs HEC harness in an existing project (Windows PowerShell)
# Usage: .\adopt.ps1 [-TargetDir <path>]
# Default target: current directory

[CmdletBinding()]
param(
    [string]$TargetDir = "."
)

$ErrorActionPreference = "Stop"
$RepoUrl = "https://github.com/jrmoraesdasilvaprsima-dotcom/hec-harness-engineering-creator"

Write-Host "==> Adopting HEC from $RepoUrl into $TargetDir" -ForegroundColor Cyan

if (-not (Test-Path -LiteralPath $TargetDir)) {
    Write-Error "Target directory '$TargetDir' does not exist."
    exit 1
}

$TmpDir = Join-Path $env:TEMP "hec-adopt-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory -Path $TmpDir | Out-Null

try {
    git clone --depth 1 $RepoUrl "$TmpDir/hec" 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Failed to clone $RepoUrl"
        exit 1
    }

    $paths = @(".claude", "CLAUDE.md", "AGENTS.md", ".opencode", "cli.js", "package.json", "lib", "test", "scripts", "config", "dashboard", "harness")
    foreach ($p in $paths) {
        $src = Join-Path "$TmpDir/hec" $p
        $dst = Join-Path $TargetDir $p
        if ((Test-Path -LiteralPath $src) -and -not (Test-Path -LiteralPath $dst)) {
            Copy-Item -LiteralPath $src -Destination $dst -Recurse -Force
            Write-Host "  + copied $p" -ForegroundColor Green
        } else {
            Write-Host "  - skipped $p (already exists or missing in source)" -ForegroundColor Yellow
        }
    }

    Write-Host "==> Done. Next steps:" -ForegroundColor Cyan
    Write-Host "    1. Review the copied files"
    Write-Host "    2. Commit: git add -A ; git commit -m 'chore: adopt HEC harness'"
    Write-Host "    3. Open in your agent and start working"
} finally {
    Remove-Item -LiteralPath $TmpDir -Recurse -Force -ErrorAction SilentlyContinue
}
