# ============================================
# Push this project to GitHub (Nuki-su/Nuki-codex)
# Fully automatic: fetch -> force push -> cleanup proxy config
# Uses the Git bundled with Codex, no install needed.
# Run:  powershell -ExecutionPolicy Bypass -File push-to-github.ps1
# ============================================

$gitRoot = "C:\Users\Nuki\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\git"
$env:Path = "$gitRoot\cmd;$gitRoot\mingw64\bin;" + $env:Path

Set-Location $PSScriptRoot

# Fix "dubious ownership" (repo was created by the Codex sandbox account)
git config --global --add safe.directory $PSScriptRoot

# Use the local proxy (detected: Clash on port 7897)
$proxy = "http://127.0.0.1:7897"
$proxyArgs = @("-c", "http.proxy=$proxy", "-c", "https.proxy=$proxy")

Write-Host ""
Write-Host "== Pushing to GitHub: Nuki-su/Nuki-codex ==" -ForegroundColor Green
Write-Host ""

git branch -M main

# 1) Fetch first so force-with-lease has up-to-date info
git @proxyArgs fetch origin 2>&1 | Out-Null

# 2) Try a normal push
git @proxyArgs push -u origin main 2>&1

if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "Remote has extra commits (usually the auto-generated README)." -ForegroundColor Yellow
    Write-Host "Force pushing this project over it (you confirmed this before)..." -ForegroundColor Yellow
    Write-Host ""

    git @proxyArgs fetch origin 2>&1 | Out-Null
    $ok = $false
    for ($i = 1; $i -le 3; $i++) {
        Write-Host "Attempt $i / 3 ..."
        git @proxyArgs push -u origin main --force-with-lease 2>&1
        if ($LASTEXITCODE -eq 0) { $ok = $true; break }
        Start-Sleep -Seconds 4
    }
    if (-not $ok) {
        Write-Host ""
        Write-Host "Push still failing. Look at the error above." -ForegroundColor Red
        Write-Host "If it is a connection error, check Clash node / proxy, then rerun this script." -ForegroundColor Yellow
    }
}

# 3) Cleanup: remove any global proxy config left from manual attempts
git config --global --unset-all http.proxy 2>$null
git config --global --unset-all https.proxy 2>$null

Write-Host ""
Write-Host "Done. You can close this window now." -ForegroundColor Green
Read-Host "Press Enter to exit"
