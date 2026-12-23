@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
if not exist "node_modules\.bin\vite.cmd" (
  call npm.cmd ci --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org/ --replace-registry-host=always
  if errorlevel 1 goto failure
)
call npm.cmd run build
if errorlevel 1 goto failure
exit /b 0
:failure
echo 构建失败，请查看上面的提示。
pause
exit /b 1
