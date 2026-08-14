# ============================================
# Start the local server (demo project)
# Run:  powershell -ExecutionPolicy Bypass -File start-server.ps1
# ============================================
Set-Location $PSScriptRoot

# 1) Make sure MySQL service is running
$svc = Get-Service MySQL80 -ErrorAction SilentlyContinue
if ($svc -and $svc.Status -ne "Running") {
    Write-Host "Starting MySQL80 service..." -ForegroundColor Yellow
    try {
        Start-Service MySQL80 -ErrorAction Stop
        Write-Host "MySQL80 started."
    } catch {
        Write-Host "[WARN] Cannot start MySQL80 automatically. Start it manually." -ForegroundColor Red
    }
} elseif (-not $svc) {
    Write-Host "[WARN] MySQL80 service not found. Make sure MySQL 8 is installed." -ForegroundColor Red
}

# 2) Port check
$busy = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if ($busy) {
    Write-Host "[WARN] Port 3000 is already in use. Close the old node process first." -ForegroundColor Red
}

# 3) Find Node.js
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { $node = "C:\Users\Nuki\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" }
if (-not (Test-Path $node)) {
    Write-Host "[ERROR] Node.js not found. Install from https://nodejs.org/" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# 4) Install dependencies if missing
if (-not (Test-Path (Join-Path $PSScriptRoot "node_modules"))) {
    Write-Host "Installing dependencies (mysql2, dotenv) ..." -ForegroundColor Yellow
    $pnpm = "C:\Users\Nuki\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin\fallback\pnpm.cmd"
    & $pnpm install --registry=https://registry.npmmirror.com
}

# 5) Start server
Write-Host ""
Write-Host "Starting local server: http://localhost:3000" -ForegroundColor Green
Write-Host "Admin account: admin    Password: 123456"
Write-Host "Press Ctrl+C to stop the server."
Write-Host ""
& $node (Join-Path $PSScriptRoot "backend\server.js")
Read-Host "Press Enter to exit"
