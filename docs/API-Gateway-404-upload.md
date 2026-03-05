# Fix "Upload 404" or "Inspect 404"

When the app shows **Upload 404** and the URL is e.g.  
`https://so0lhiobu0.execute-api.ap-south-1.amazonaws.com/get-upload-url`,  
the request reaches API Gateway but **no route exists** for that path. The app calls **POST /get-upload-url** (returns pre-signed S3 URL) and **POST /inspect** (analyzes image).

---

## If your URL has NO stage (e.g. .../upload not .../prod/upload) – HTTP API (visai)

Your API is an **HTTP API** (v2) with stage **$default**. Add the routes with the script (recommended) or in the console.

### Option 1: Run the HTTP API script (recommended)

From the project root, in a terminal where **AWS CLI** is in PATH:

```powershell
.\scripts\add-http-api-routes.ps1
```

Or with parameters:

```powershell
.\scripts\add-http-api-routes.ps1 -ApiId so0lhiobu0 -LambdaUpload "visai-get-upload-url" -LambdaInspect "visai-inspect" -Region ap-south-1
```

This creates **POST /get-upload-url** and **POST /inspect** with Lambda proxy integration and adds invoke permission. Then try **Upload & analyze** again.

### Option 2: Copy-paste AWS CLI commands (HTTP API)

Run these in a terminal where **aws** works (region **ap-south-1**, API **so0lhiobu0**). Replace `ACCOUNT_ID` with your AWS account ID (run `aws sts get-caller-identity --query Account --output text` to get it).

```bash
set API_ID=so0lhiobu0
set REGION=ap-south-1
set ACCOUNT_ID=YOUR_ACCOUNT_ID

aws apigatewayv2 create-integration --api-id %API_ID% --integration-type AWS_PROXY --integration-uri arn:aws:lambda:%REGION%:%ACCOUNT_ID%:function:visai-get-upload-url --payload-format-version 2.0 --region %REGION% --output json
```
From the JSON output, copy the **IntegrationId** value. Then (replace `INT_ID_UPLOAD` with that value):

```bash
aws apigatewayv2 create-route --api-id %API_ID% --route-key "POST /get-upload-url" --target "integrations/INT_ID_UPLOAD" --region %REGION%
```

Repeat for inspect: create-integration with **visai-inspect**, then create-route with **POST /inspect**. Then add Lambda permission:

```bash
aws lambda add-permission --function-name visai-get-upload-url --statement-id httpapi-so0lhiobu0 --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn arn:aws:execute-api:%REGION%:%ACCOUNT_ID%:%API_ID%/* --region %REGION%
aws lambda add-permission --function-name visai-inspect --statement-id httpapi-so0lhiobu0 --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn arn:aws:execute-api:%REGION%:%ACCOUNT_ID%:%API_ID%/* --region %REGION%
```

**PowerShell** (run from project root; gets IntegrationId automatically):

```powershell
$ApiId = "so0lhiobu0"; $Region = "ap-south-1"
$arn1 = (aws lambda get-function --function-name visai-get-upload-url --region $Region --query "Configuration.FunctionArn" --output text)
$int1 = (aws apigatewayv2 create-integration --api-id $ApiId --integration-type AWS_PROXY --integration-uri $arn1 --payload-format-version 2.0 --region $Region --query IntegrationId --output text)
aws apigatewayv2 create-route --api-id $ApiId --route-key "POST /get-upload-url" --target "integrations/$int1" --region $Region
$arn2 = (aws lambda get-function --function-name visai-inspect --region $Region --query "Configuration.FunctionArn" --output text)
$int2 = (aws apigatewayv2 create-integration --api-id $ApiId --integration-type AWS_PROXY --integration-uri $arn2 --payload-format-version 2.0 --region $Region --query IntegrationId --output text)
aws apigatewayv2 create-route --api-id $ApiId --route-key "POST /inspect" --target "integrations/$int2" --region $Region
$acc = (aws sts get-caller-identity --query Account --output text)
$src = "arn:aws:execute-api:${Region}:${acc}:${ApiId}/*"
aws lambda add-permission --function-name visai-get-upload-url --statement-id httpapi-$ApiId --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn $src --region $Region 2>$null
aws lambda add-permission --function-name visai-inspect --statement-id httpapi-$ApiId --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn $src --region $Region 2>$null
Write-Host "Done. Try Upload & analyze again."
```

### Option 3: Add routes in the console

1. **API Gateway** (region **ap-south-1**) → open API **visai** (ID so0lhiobu0).
2. Left pane → **Routes**.
3. **Create route** · **Method:** POST · **Path:** `/get-upload-url` · **Integration:** create/attach Lambda **visai-get-upload-url** (returns pre-signed S3 URL; Lambda proxy, payload 2.0) · Save.
4. **Create route** · **Method:** POST · **Path:** `/inspect` · **Integration:** Lambda **visai-inspect** (analyzes image) · Save.
5. Try the app again.

**Frontend .env:**  
`VITE_API_BASE_URL=https://so0lhiobu0.execute-api.ap-south-1.amazonaws.com`  
(no trailing slash.)

---

## If your URL HAS a stage (e.g. .../prod/upload) – REST API

### Option A: Run the script (REST API only)

From the project root, terminal where **AWS CLI** is in PATH:

```powershell
.\scripts\add-api-routes.ps1 -LambdaUpload "visai-get-upload-url" -LambdaInspect "visai-inspect" -Stage prod
```

(Use `-Stage '$default'` for $default stage.) The script creates **POST /get-upload-url** and **POST /inspect** and deploys.

### Option B: REST API – manual in console

1. **API Gateway** → your API → **Resources**.
2. **Create resource** `get-upload-url` → on **/get-upload-url** create **POST** method → Integration: **Lambda** → **visai-get-upload-url** → Save (add permission if asked).
3. **Create resource** `inspect` → on **/inspect** create **POST** method → Integration: **Lambda** → **visai-inspect** → Save.
4. **Actions** → **Deploy API** → choose your stage (e.g. **prod**) → **Deploy**.
5. Retry **Upload & analyze**.

For CORS (if you get "Could not reach the API" or CORS errors), see [CORS-setup.md](CORS-setup.md).

---

## Authorizer error: "doesn't include a route with path /* having an integration..."

If you see an error like:
`The API with ID so0lhiobu0 doesn't include a route with path /* having an integration arn:aws:lambda:...:function:visai-get-upload-url`  
then an **authorizer** on the API is misconfigured (it’s tied to the wrong Lambda or to a `/*` route that doesn’t exist). Fix it so **/get-upload-url** and **/inspect** are not blocked.

### Fix 1: Use no auth on /get-upload-url and /inspect (REST API – simplest)

1. **API Gateway** → your API → **Resources**.
2. Click **POST** under **/get-upload-url** → **Method Request**.
3. Set **Authorization** to **None** (instead of the authorizer). Save.
4. Click **POST** under **/inspect** → **Method Request** → **Authorization**: **None**. Save.
5. **Actions** → **Deploy API** → your stage → **Deploy**.

Your Lambdas (visai-get-upload-url, visai-inspect) are **route integrations**, not authorizers. They should not be used as the authorizer Lambda.

### Fix 2: Delete the authorizer (REST API – if you don’t need it)

To remove the authorizer from the API (authorizer ID `od7k63`):

```bash
aws apigateway delete-authorizer --rest-api-id so0lhiobu0 --authorizer-id od7k63 --region ap-south-1
```

Then **Deploy API** again. After that, ensure **POST /get-upload-url** and **POST /inspect** have **Authorization: None** (Method Request).
