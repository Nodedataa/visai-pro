# Enable CORS on API Gateway HTTP API (v2) so the browser can call the API directly.
# Run from project root. Requires AWS CLI.
# Usage: .\scripts\enable-http-api-cors.ps1
#   Or: .\scripts\enable-http-api-cors.ps1 -ApiId so0lhiobu0 -Region ap-south-1

param(
    [string] $ApiId = "so0lhiobu0",
    [string] $Region = "ap-south-1"
)

$ErrorActionPreference = "Stop"
Write-Host "Enabling CORS on HTTP API $ApiId ($Region)..." -ForegroundColor Cyan

# Allow all origins, POST/PUT/OPTIONS, Content-Type and Authorization headers
# Shorthand: AllowOrigins=*,AllowMethods=POST,PUT,OPTIONS,AllowHeaders=content-type,authorization
$cors = "AllowOrigins=*,AllowMethods=POST,PUT,OPTIONS,AllowHeaders=content-type,authorization"
aws apigatewayv2 update-api --api-id $ApiId --region $Region --cors-configuration $cors --output json | Out-Null

Write-Host "CORS enabled. AllowOrigins=*, Methods=POST,PUT,OPTIONS, Headers=content-type,authorization" -ForegroundColor Green
Write-Host "Try Upload & analyse again (no deploy needed for HTTP API CORS)." -ForegroundColor Gray
