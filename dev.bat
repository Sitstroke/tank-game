@echo off
chcp 65001 >nul
cd /d %~dp0
title Steel Arena Dev

echo ==========================================
echo   Steel Arena - Dev Mode
echo ==========================================
echo.
echo [*] Starting servers...
echo      Frontend: http://localhost:5173
echo      Backend:  ws://localhost:3001
echo.

start "SteelArena-Server" /MIN node dist-server/server.js
start "SteelArena-Vite" /MIN cmd /c "npx vite --host"

echo [OK] Dev servers started.
echo.
echo Press any key to stop all servers...
pause >nul

taskkill /fi "WindowTitle eq SteelArena-Server*" /f >nul 2>&1
taskkill /fi "WindowTitle eq SteelArena-Vite*" /f >nul 2>&1
echo [OK] All servers stopped.
