@echo off
chcp 65001 >nul
cd /d %~dp0
title Steel Arena Server

echo ==========================================
echo   Steel Arena - Game Server
echo ==========================================
echo.

if not exist dist\index.html (
  echo [WARN] Frontend not built. Run setup.bat first.
  pause
  exit /b
)

echo [OK] Starting server on port 3001...
echo.
echo      Local: http://localhost:3001
echo.
echo      Close this window = Stop server
echo.
echo ==========================================

node dist-server/server.js
if errorlevel 1 (
  echo.
  echo [FAILED] Server exited with error code %errorlevel%
  pause
)
