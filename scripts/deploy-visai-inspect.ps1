# Build backend and deploy visai-inspect Lambda (zip + AWS CLI).
# Requires: AWS CLI installed and configured (aws configure).
# Run from project root: .\scripts\deploy-visai-inspect.ps1
#
# Usage:
#   .\scripts\deploy-visai-inspect.ps1
#   .\scripts\deploy-visai-inspect.ps1 -FunctionName "visai-inspect" -Region ap-south-1

param(
    [string] $FunctionName = "visai-inspect",
    [string] $Region = "ap-south-1"
)

$ErrorActionPreference = "Stop"
$ProjectRoot = $PSScriptRoot + "\.."
$BackendDir = Join-Path $ProjectRoot "backend"
$ZipPath = Join-Path $BackendDir "lambda.zip"

Write-Host "Deploying $FunctionName (region: $Region)" -ForegroundColor Cyan
Write-Host ""

# 1. Build
Write-Host "Step 1: Building backend..." -ForegroundColor Gray
Push-Location $BackendDir
try {
    npm run build
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
    Pop-Location
}

# 2. Zip (dist + node_modules)
Write-Host "Step 2: Creating lambda.zip (dist + node_modules)..." -ForegroundColor Gray
if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }
Push-Location $BackendDir
try {
    Compress-Archive -Path "dist", "node_modules" -DestinationPath "lambda.zip" -Force
} finally {
    Pop-Location
}

$zipSize = (Get-Item $ZipPath).Length / 1MB
Write-Host "  Created $ZipPath ($([math]::Round($zipSize, 2)) MB)" -ForegroundColor Gray

# 3. Update Lambda (fileb:// with forward slashes; avoid PowerShell stderr = throw)
Write-Host "Step 3: Updating Lambda code..." -ForegroundColor Gray
$zipFileArg = "fileb://" + ($ZipPath -replace '\\', '/')
$prevErrorAction = $ErrorActionPreference
$ErrorActionPreference = "Continue"
try {
    $awsOut = aws lambda update-function-code `
        --function-name $FunctionName `
        --zip-file $zipFileArg `
        --region $Region `
        --output json 2>&1
} finally {
    $ErrorActionPreference = $prevErrorAction
}
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Lambda update failed." -ForegroundColor Red
    if ($awsOut) { Write-Host $awsOut -ForegroundColor Red }
    if ($awsOut -match "NoCredentials|Unable to locate credentials") {
        Write-Host ""
        Write-Host "Configure AWS credentials first:" -ForegroundColor Yellow
        Write-Host "  Option A: aws configure" -ForegroundColor Gray
        Write-Host "    (enter Access Key ID, Secret Access Key, region ap-south-1)" -ForegroundColor Gray
        Write-Host "  Option B (SSO): aws configure sso" -ForegroundColor Gray
        Write-Host "  Option C: Set env vars AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION" -ForegroundColor Gray
    }
    Write-Host "Check: AWS CLI (aws configure), function name, and region." -ForegroundColor Gray
    exit 1
}

Write-Host "Done. visai-inspect Lambda updated successfully." -ForegroundColor Green
Write-Host "  Set Handler to: dist/index.handler (Configuration -> General configuration -> Edit)." -ForegroundColor Yellow
Write-Host "  Using index.handler causes 'Cannot find module index'. Use dist/index.handler." -ForegroundColor Gray
