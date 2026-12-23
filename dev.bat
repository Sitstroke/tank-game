@echo off
cd /d "%~dp0"
if not exist "node_modules\.bin\vite.cmd" call build.bat
if errorlevel 1 exit /b 1
call npm.cmd run dev
