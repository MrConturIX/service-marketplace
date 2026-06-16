@echo off
REM Двойной клик по этому файлу запускает Servio на Windows.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start.ps1"
echo.
pause
