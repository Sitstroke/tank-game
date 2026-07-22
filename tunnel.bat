@echo off
title 钢铁乱斗 - 内网穿透
cd /d "%~dp0"

echo ========================================
echo   钢铁乱斗 内网穿透 (bore)
echo   为已运行的服务器开启公网访问
echo ========================================
echo.
echo     使用服务: bore.pub (免费)
echo     需要先启动游戏服务器 (start.bat)
echo.

bore.exe local 3001 --to bore.pub

echo.
echo [!] 穿透连接已断开
pause
