# Add POST /get-upload-url and POST /inspect to an API Gateway HTTP API (v2).
# Use this when your invoke URL has NO stage (e.g. .../get-upload-url not .../prod/get-upload-url).
# Requires: AWS CLI. Run from project root.
#
# Usage:
#   .\scripts\add-http-api-routes.ps1
#   Or: .\scripts\add-http-api-routes.ps1 -ApiId so0lhiobu0 -LambdaUpload "visai-get-upload-url" -LambdaInspect "visai-inspect"

param(
    [string] $ApiId = "so0lhiobu0",
    [string] $LambdaUpload = "visai-get-upload-url",
    [string] $LambdaInspect = "visai-inspect",
    [string] $Region = "ap-south-1"
)

$ErrorActionPreference = "Stop"

Write-Host "HTTP API (v2): $ApiId  Region: $Region" -ForegroundColor Gray
Write-Host "  POST /get-upload-url -> $LambdaUpload (pre-signed S3 URL)" -ForegroundColor Gray
Write-Host "  POST /inspect       -> $LambdaInspect (analyzes image)" -ForegroundColor Gray

function Get-LambdaArn {
    param([string]$Name)
    $arn = (aws lambda get-function --function-name $Name --region $Region --query "Configuration.FunctionArn" --output text 2>$null)
    if (-not $arn) {
        Write-Host "ERROR: Lambda '$Name' not found in $Region." -ForegroundColor Red
        exit 1
    }
    return $arn
}

function New-IntegrationAndRoute {
    param([string]$RouteKey, [string]$LambdaName)
    $routesJson = aws apigatewayv2 get-routes --api-id $ApiId --region $Region --output json 2>$null
    if ($routesJson) {
        $existingRoute = ($routesJson | ConvertFrom-Json).Items | Where-Object { $_.RouteKey -eq $RouteKey }
        if ($existingRoute) {
            Write-Host "  $RouteKey already exists, skipping." -ForegroundColor Cyan
            return
        }
    }
    $arn = Get-LambdaArn -Name $LambdaName
    $intId = $null
    $intList = aws apigatewayv2 get-integrations --api-id $ApiId --region $Region --output json 2>$null | ConvertFrom-Json
    $items = if ($intList -and $intList.Items) { @($intList.Items) } else { @() }
    $existing = $items | Where-Object { $_.IntegrationUri -eq $arn }
    if ($existing) {
        $intId = $existing[0].IntegrationId
    } else {
        $out = aws apigatewayv2 create-integration `
            --api-id $ApiId `
            --integration-type AWS_PROXY `
            --integration-uri $arn `
            --payload-format-version 2.0 `
            --region $Region `
            --output json 2>&1
        if ($LASTEXITCODE -ne 0) {
            Write-Host "ERROR: create-integration failed: $out" -ForegroundColor Red
            exit 1
        }
        $intId = ($out | ConvertFrom-Json).IntegrationId
    }
    $target = "integrations/$intId"
    aws apigatewayv2 create-route --api-id $ApiId --route-key $RouteKey --target $target --region $Region --output json | Out-Null
    Write-Host "  $RouteKey -> $LambdaName" -ForegroundColor Green
}

# Lambda permission so API Gateway can invoke (HTTP API execution ARN)
$accountId = (aws sts get-caller-identity --query Account --output text 2>$null)
if (-not $accountId) { Write-Host "ERROR: Could not get AWS account ID. Run aws configure." -ForegroundColor Red; exit 1 }
$sourceArn = "arn:aws:execute-api:${Region}:${accountId}:${ApiId}/*"
foreach ($name in @($LambdaUpload, $LambdaInspect)) {
    aws lambda add-permission --function-name $name --statement-id "httpapi-$ApiId" --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn $sourceArn --region $Region 2>$null
}

# Create integrations and routes
New-IntegrationAndRoute -RouteKey "POST /get-upload-url" -LambdaName $LambdaUpload
New-IntegrationAndRoute -RouteKey "POST /inspect" -LambdaName $LambdaInspect

Write-Host "Done. Invoke URL: https://$ApiId.execute-api.$Region.amazonaws.com" -ForegroundColor Green
Write-Host "  POST .../get-upload-url (pre-signed S3 URL), POST .../inspect (analyzes image)" -ForegroundColor Gray
