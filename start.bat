@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
title Steel Arena
if exist "runtime\node.exe" goto portable
where node.exe >nul 2>nul
if errorlevel 1 (
  echo 请先安装 Node.js 22 或 24，然后重新运行。
  pause
  exit /b 1
)
if not exist "dist\index.html" goto rebuild
if not exist "dist-server\arena.js" goto rebuild
if not exist "node_modules\colyseus\package.json" goto rebuild
if exist "scripts\needs-build.mjs" (
  node.exe scripts\needs-build.mjs
  if errorlevel 1 goto rebuild
)
goto run
:rebuild
call build.bat
if errorlevel 1 exit /b 1
:run
node.exe "%~dp0dist-server\server.js"
goto stopped
:portable
"runtime\node.exe" "%~dp0dist-server\server.js"
:stopped
if errorlevel 1 pause
