@echo off
chcp 65001 >nul
cd /d %~dp0
title Steel Arena Builder

echo ==========================================
echo   Steel Arena - Build Frontend
echo ==========================================
echo.

:: Check if dependencies installed
if not exist node_modules\colyseus (
  echo [*] Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [FAILED] npm install failed.
    pause
    exit /b
  )
)

echo [*] Building frontend with Vite...
call npm run build
if errorlevel 1 (
  echo [FAILED] Build failed. Check Node.js version (v18+).
  pause
  exit /b
)

echo.
echo [DONE] Build successful! Run start.bat to play.
pause
