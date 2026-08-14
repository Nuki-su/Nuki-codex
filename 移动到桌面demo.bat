@echo off
setlocal
cd /d "%~dp0"

rem ============================================
rem Copy project to Desktop\demo (ASCII-safe version)
rem 1) Close the running server first (task manager -> end node.exe)
rem 2) Double-click this file
rem ============================================

set "DEST=C:\Users\Nuki\Desktop\demo"

if not exist "%DEST%" (
  echo Creating %DEST% ...
  mkdir "%DEST%"
)

echo Copying backend ...
robocopy "backend" "%DEST%\backend" /E /NFL /NDL /NJH /NJS

echo Copying frontend ...
robocopy "frontend" "%DEST%\frontend" /E /NFL /NDL /NJH /NJS

copy /Y "start.bat" "%DEST%\start.bat"
copy /Y "README.md" "%DEST%\README.md"

echo.
echo ============================================
echo DONE. Files are now in: %DEST%
echo Open that folder and double-click start.bat
echo ============================================
pause
