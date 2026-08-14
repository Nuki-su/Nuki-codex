# ============================================
# Copy the project to Desktop\demo
# Run:  powershell -ExecutionPolicy Bypass -File move-to-desktop.ps1
# ============================================
$src = $PSScriptRoot
$dst = "C:\Users\Nuki\Desktop\demo"

if (-not (Test-Path $dst)) {
    New-Item -ItemType Directory -Path $dst -Force | Out-Null
}

Copy-Item "$src\backend", "$src\frontend", "$src\start.bat", "$src\start-server.ps1", "$src\README.md" -Destination $dst -Recurse -Force

Write-Host ""
Write-Host "Done. Files copied to: $dst" -ForegroundColor Green
Write-Host 'Open that folder, then run:  powershell -ExecutionPolicy Bypass -File start-server.ps1'
Write-Host ""
Read-Host "Press Enter to exit"
