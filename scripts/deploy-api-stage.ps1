# Deploy API Gateway to a stage (no resource changes).
# Requires AWS CLI. Usage: .\scripts\deploy-api-stage.ps1 -Stage prod

param(
    [string] $Stage = "prod",
    [string] $ApiId = "so0lhiobu0",
    [string] $Region = "ap-south-1"
)

$ErrorActionPreference = "Stop"
aws apigateway create-deployment --rest-api-id $ApiId --stage-name $Stage --region $Region
Write-Host "Deployed to $Stage. URL: https://$ApiId.execute-api.$Region.amazonaws.com/$Stage" -ForegroundColor Green
