@echo off
setlocal
cd /d "%~dp0"
set "STEEL_ENTRY=%~dp0dist-server\server.js"
powershell.exe -NoProfile -NonInteractive -Command "$entry=[char]34+$env:STEEL_ENTRY+[char]34; $servers=@(Get-CimInstance -ClassName Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -and $_.CommandLine.EndsWith(' '+$entry,[StringComparison]::OrdinalIgnoreCase) }); if ($servers.Count -eq 1) { Stop-Process -Id $servers[0].ProcessId -ErrorAction Stop; Write-Host 'Steel Arena stopped.' } else { Write-Host 'No unique local Steel Arena launcher found. Use Ctrl+C in its original window.' }"
pause
