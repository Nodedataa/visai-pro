# Fix: "Internal Server Error" from /inspect

When the app shows **Internal Server Error** and the response body is only `{ "message": "Internal Server Error" }`, the response is usually from **API Gateway** because the Lambda failed (timeout, crash, or didn’t return a valid response). Fix the Lambda so it can run and return JSON.

---

## 1. Check CloudWatch (see the real error)

1. **AWS Console** → **CloudWatch** → **Log groups**.
2. Open **/aws/lambda/visai-inspect**.
3. Open the **latest log stream** (top of the list).
4. Look at the most recent **ERROR** or **REPORT** lines:
   - **Runtime.ImportModuleError** / **Cannot find module** → set **Handler** to **`dist/index.handler`** (see [Lambda-Cannot-find-module-index.md](Lambda-Cannot-find-module-index.md)).
   - **Runtime.UserCodeSyntaxError** / **Unexpected token '??'** → redeploy the backend (it is now compiled for ES2019 so `??` is not used in the output).
   - **Task timed out** / **Duration: 3000 ms** → increase **Timeout** (step 2 below).
   - **JavaScript heap out of memory** / **Memory** → increase **Memory** (step 2 below).
   - **AccessDeniedException** / **ResourceNotFoundException** → fix IAM or env (step 3).

---

## 2. Set timeout and memory

1. **Lambda** → **visai-inspect** → **Configuration** → **General configuration** → **Edit**.
2. Set:
   - **Timeout:** **1 min 0 sec** (or **2 min 0 sec**). Default 3 s is too short for Bedrock.
   - **Memory:** **512 MB** (or **1024 MB**). Avoids out-of-memory errors.
3. **Save**.

---

## 3. Set required environment variables

1. **Lambda** → **visai-inspect** → **Configuration** → **Environment variables** → **Edit**.
2. Add or confirm:
   - **VISAI_IMAGES_BUCKET** = your S3 bucket name (e.g. **`visaipro1`**), no slashes.
   - **BEDROCK_INFERENCE_PROFILE_ARN** = your Bedrock **inference profile ARN** (for Nova Pro; create in Bedrock → Inference profiles if needed).
3. **Save**.

---

## 4. Redeploy the Lambda code

So the handler and error handling are correct:

1. On your PC:
   ```powershell
   cd "c:\Projects\VisAI\AI for Bharath\VisAi Pro\backend"
   npm run build
   Compress-Archive -Path dist, node_modules -DestinationPath lambda.zip -Force
   ```
2. **Lambda** → **visai-inspect** → **Code** → **Upload from** → **.zip file** → select `backend\lambda.zip` → **Save**.
3. Confirm **Handler** is **`dist/index.handler`** (Configuration → General configuration → Edit).

---

## Checklist

| Item | What to do |
|------|------------|
| Handler | **dist/index.handler** |
| Timeout | **1 min** or more |
| Memory | **512 MB** or **1024 MB** |
| VISAI_IMAGES_BUCKET | Bucket name only (e.g. **visaipro1**) |
| BEDROCK_INFERENCE_PROFILE_ARN | Inference profile ARN for Nova Pro |
| Code | Latest backend zip deployed |

After these, run inspection again. If it still fails, the **latest** CloudWatch log stream will show the current error.
