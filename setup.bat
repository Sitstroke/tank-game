@echo off
chcp 65001 >nul
cd /d %~dp0
echo ==========================================
echo   Steel Arena - Clean Setup
echo ==========================================
echo.

:: Delete old node_modules
if exist node_modules (
  echo [*] Removing old node_modules...
  rmdir /s /q node_modules
)

if exist package-lock.json del /q package-lock.json

echo [*] Installing dependencies...
call npm install
if errorlevel 1 (
  echo.
  echo [FAILED] npm install failed. Check network.
  pause
  exit /b
)

echo [*] Building frontend...
call npm run build
if errorlevel 1 (
  echo.
  echo [FAILED] Build failed. Check Node.js version ^(v18+^).
  pause
  exit /b
)

echo.
echo [DONE] Setup complete! Run start.bat to play.
pause
