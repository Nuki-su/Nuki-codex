@echo off
setlocal
cd /d "%~dp0"
title Login System Server

rem ============================================
rem One-click local start:
rem   1) make sure MySQL service is running
rem   2) start local server at http://localhost:3000
rem ============================================

rem 1) MySQL service check (locale-independent, via PowerShell)
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $s = Get-Service MySQL80 -ErrorAction Stop; if ($s.Status -ne 'Running') { Write-Host 'Starting MySQL80 service...'; Start-Service MySQL80 -ErrorAction SilentlyContinue } } catch { Write-Host '[WARN] MySQL80 not found or cannot start. Start it manually if needed.' }"

rem 2) Check port 3000
netstat -ano | findstr ":3000" | findstr "LISTENING" >nul && echo [WARN] Port 3000 is already in use. Close the old node process first.

rem 3) Find Node.js
set "NODE="
where node >nul 2>nul && set "NODE=node"
if not defined NODE if exist "%ProgramFiles%\nodejs\node.exe" set "NODE=%ProgramFiles%\nodejs\node.exe"
if not defined NODE if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE=%ProgramFiles(x86)%\nodejs\node.exe"
if not defined NODE if exist "C:\Users\Nuki\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" set "NODE=C:\Users\Nuki\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"

if not defined NODE (
  echo [ERROR] Node.js not found. Install it from https://nodejs.org/
  pause
  exit /b 1
)

rem 4) Install dependencies if missing
if not exist "node_modules" (
  echo Installing dependencies (mysql2, dotenv)...
  call "C:\Users\Nuki\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin\fallback\pnpm.cmd" install --registry=https://registry.npmmirror.com
)

rem 5) Start server
echo.
echo Starting local server: http://localhost:3000
echo Admin account: admin    Password: 123456
echo Press Ctrl+C to stop the server.
echo.
"%NODE%" "backend\server.js"
pause
