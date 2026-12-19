@echo off
setlocal
cd /d "%~dp0"
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "%~dp0standalone.ps1" -Stop
if errorlevel 1 (
 if not defined TUNTUN_HEADLESS pause
 exit /b 1
)
exit /b 0
