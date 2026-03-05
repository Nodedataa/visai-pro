@echo off
REM Add POST /upload and POST /inspect to HTTP API (visai). Run from project root. Requires AWS CLI.
cd /d "%~dp0.."
powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\add-http-api-routes.ps1"
pause
