# Add POST /get-upload-url and POST /inspect to API Gateway and deploy to a stage (default: dev).
# Requires: AWS CLI configured (aws configure). Run from repo root.
#
# Two Lambdas (recommended) – prod:
#   .\scripts\add-api-routes.ps1 -LambdaUpload "visai-get-upload-url" -LambdaInspect "visai-inspect" -Stage prod
# Dev (default): omit -Stage or use -Stage dev
#
# Single Lambda (both routes to same function):
#   .\scripts\add-api-routes.ps1 -LambdaFunctionName "YourLambdaName" -Stage prod

param(
    [Parameter(Mandatory = $false)]
    [string] $LambdaFunctionName = $env:LAMBDA_FUNCTION_NAME,
    [string] $LambdaUpload = $env:LAMBDA_UPLOAD,
    [string] $LambdaInspect = $env:LAMBDA_INSPECT,
    [string] $ApiId = "so0lhiobu0",
    [string] $Region = "ap-south-1",
    [string] $Stage = '$default'
)

$ErrorActionPreference = "Stop"

# If only one Lambda name given, use it for both
if ($LambdaFunctionName -and -not $LambdaUpload) { $LambdaUpload = $LambdaFunctionName }
if ($LambdaFunctionName -and -not $LambdaInspect) { $LambdaInspect = $LambdaFunctionName }

if (-not $LambdaUpload -or -not $LambdaInspect) {
    Write-Host "Set Lambda names and run again. Two functions (recommended):" -ForegroundColor Yellow
    Write-Host '  .\scripts\add-api-routes.ps1 -LambdaUpload "visai-get-upload-url" -LambdaInspect "visai-inspect"' -ForegroundColor Cyan
    Write-Host "Or env: LAMBDA_UPLOAD=visai-get-upload-url; LAMBDA_INSPECT=visai-inspect; .\scripts\add-api-routes.ps1" -ForegroundColor Cyan
    exit 1
}

Write-Host "API: $ApiId  Region: $Region  Stage: $Stage" -ForegroundColor Gray
Write-Host "  /get-upload-url -> $LambdaUpload" -ForegroundColor Gray
Write-Host "  /inspect        -> $LambdaInspect" -ForegroundColor Gray

function Get-LambdaInvokeUri {
    param([string]$Name)
    $arn = (aws lambda get-function --function-name $Name --region $Region --query "Configuration.FunctionArn" --output text 2>$null)
    if (-not $arn) {
        Write-Host "ERROR: Could not get Lambda '$Name' in $Region. Check name and AWS CLI." -ForegroundColor Red
        exit 1
    }
    return "arn:aws:apigateway:${Region}:lambda:path/2015-03-31/functions/${arn}/invocations"
}

$uriUpload = Get-LambdaInvokeUri -Name $LambdaUpload
$uriInspect = Get-LambdaInvokeUri -Name $LambdaInspect

# Get root resource ID
$resourcesJson = aws apigateway get-resources --rest-api-id $ApiId --region $Region --output json
$rootId = ($resourcesJson | ConvertFrom-Json).items | Where-Object { $_.path -eq "/" } | Select-Object -ExpandProperty id
if (-not $rootId) {
    Write-Host "ERROR: Could not get root resource for API $ApiId" -ForegroundColor Red
    exit 1
}

function Ensure-Resource {
    param([string]$PathPart)
    $resources = (aws apigateway get-resources --rest-api-id $ApiId --region $Region --output json | ConvertFrom-Json).items
    $existing = $resources | Where-Object { $_.pathPart -eq $PathPart }
    if ($existing) {
        return $existing.id
    }
    $out = aws apigateway create-resource --rest-api-id $ApiId --parent-id $rootId --path-part $PathPart --region $Region --output json | ConvertFrom-Json
    return $out.id
}

function Set-PostMethod {
    param([string]$ResourceId, [string]$Uri)
    aws apigateway put-method --rest-api-id $ApiId --resource-id $ResourceId --http-method POST --authorization-type NONE --region $Region --no-api-key-required | Out-Null
    aws apigateway put-integration --rest-api-id $ApiId --resource-id $ResourceId --http-method POST --type AWS_PROXY --integration-http-method POST --uri $Uri --region $Region | Out-Null
}

$sourceArn = "arn:aws:execute-api:${Region}:*:${ApiId}/*/POST/*"
foreach ($name in @($LambdaUpload, $LambdaInspect)) {
    aws lambda add-permission --function-name $name --statement-id "apig-$ApiId-$Stage" --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn $sourceArn --region $Region 2>$null
}

$resUpload = Ensure-Resource -PathPart "get-upload-url"
Write-Host "Resource /get-upload-url -> $resUpload" -ForegroundColor Green
Set-PostMethod -ResourceId $resUpload -Uri $uriUpload
Write-Host "  POST -> $LambdaUpload" -ForegroundColor Green

$resInspect = Ensure-Resource -PathPart "inspect"
Write-Host "Resource /inspect -> $resInspect" -ForegroundColor Green
Set-PostMethod -ResourceId $resInspect -Uri $uriInspect
Write-Host "  POST -> $LambdaInspect" -ForegroundColor Green

Write-Host "Deploying to stage '$Stage'..." -ForegroundColor Cyan
aws apigateway create-deployment --rest-api-id $ApiId --stage-name $Stage --region $Region --output json | Out-Null
Write-Host "Done. Invoke URL: https://$ApiId.execute-api.$Region.amazonaws.com/$Stage" -ForegroundColor Green
Write-Host "Try: POST .../$Stage/get-upload-url  and  POST .../$Stage/inspect" -ForegroundColor Gray
