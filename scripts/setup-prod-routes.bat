@echo off
REM Creates /upload and /inspect on API Gateway and deploys to prod.
REM Run from project root. Requires: AWS CLI in PATH and configured (aws configure).
cd /d "%~dp0.."
powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\add-api-routes.ps1" -LambdaUpload "visai-get-upload-url" -LambdaInspect "visai-inspect" -Stage "$default"
pause
