@echo off
chcp 65001 >nul
cd /d %~dp0
title Steel Arena - Stop

echo Stopping Steel Arena server...

:: Find and kill node process running from this folder
for /f "tokens=2 delims=," %%a in ('tasklist /fi "WindowTitle eq Steel Arena Server*" /fo csv /nh 2^>nul') do (
  taskkill /f /pid %%a >nul 2>&1
)

:: Also kill by port
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3001 "') do (
  taskkill /f /pid %%a >nul 2>&1
)

echo [OK] Server stopped. Port 3001 released.
pause
