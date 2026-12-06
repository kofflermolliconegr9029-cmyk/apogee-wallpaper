@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0monitor-startup.ps1" -Remove
pause
