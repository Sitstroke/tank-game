@echo off
chcp 65001 >nul
cd /d %~dp0
title Steel Arena Public

echo ==========================================
echo   Steel Arena - Public Server (bore tunnel)
echo ==========================================
echo.
echo [1/2] Starting game server...

start "SteelArena-Server" /MIN node dist-server/server.js
if errorlevel 1 (
  echo [FAILED] Game server failed to start.
  pause
  exit /b
)

timeout /t 3 /nobreak >nul
echo [OK] Game server running on port 3001.
echo.
echo [2/2] Starting bore tunnel...
echo      Getting public URL from bore.pub...
echo.

bore.exe local 3001 --to bore.pub

echo.
echo [INFO] Tunnel closed.
pause
