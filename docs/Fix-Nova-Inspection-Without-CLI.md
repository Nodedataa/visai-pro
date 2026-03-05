# Fix "Inspection failed" – Nova Pro "on-demand not supported"

**Quick fix:** Your account does not allow on-demand model invocation for Nova Pro. You must use an **inference profile**.

1. **Bedrock** → **Inference profiles** → **Create** → Name e.g. `visai-nova-pro` → **Model:** Amazon **Nova Pro** → **Create** → copy the **ARN**.
2. **Lambda** → **visai-inspect** → **Configuration** → **Environment variables** → **Edit** → Add **BEDROCK_INFERENCE_PROFILE_ARN** = *(paste ARN)* → **Save**.
3. **Redeploy** the Lambda code: build and zip the backend, then Lambda → **Code** → **Upload from** → **.zip file** → select `backend\lambda.zip` → **Save**. Then run inspection again.

---

The app uses **Nova Pro on Amazon Bedrock** for vision. The inspection can fail with:

- **"Invocation of model ID amazon.nova-pro-v1:0 with on-demand throughput isn't supported"**, or  
- **"Invocation of model ID anthropic.claude-3-5-sonnet-20241022-v2:0 with on-demand throughput isn't supported"**

In both cases, your account/region requires using an **inference profile** instead of the raw model ID. Use **Option 0** first; if you prefer not to use profiles, try Option 1 or 2.

---

## Option 0: Use an inference profile (recommended when on-demand is not supported)

When the error says *"Retry your request with the ID or ARN of an inference profile that contains this model"*, you must use an inference profile.

### Step 1: Create an inference profile in Bedrock

1. **AWS Console** → **Bedrock** → **Inference profiles** (left pane).
2. **Create inference profile**.
3. **Name:** e.g. `visai-nova-pro-vision`.
4. **Model source:** Choose **Single model** → select **Amazon** → **Nova Pro** (default vision model). Ensure the region matches your Lambda (e.g. **ap-south-1** or use cross-region).
5. **Create** and copy the **ARN** (e.g. `arn:aws:bedrock:ap-south-1:123456789012:inference-profile/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`).

### Step 2: Set the ARN on the Lambda

1. **Lambda** → **visai-inspect** → **Configuration** → **Environment variables** → **Edit**.
2. Add (or edit):  
   **Name:** `BEDROCK_INFERENCE_PROFILE_ARN`  
   **Value:** *(paste the inference profile ARN from Step 1)*  
   You can use `INFERENCE_PROFILE_ARN` instead if you prefer.
3. **Save**.

### Step 3: Deploy code that supports inference profiles (required)

**If you added the ARN but still see the same error** (message still shows a model ID), the Lambda is still running **old code** that does not read `BEDROCK_INFERENCE_PROFILE_ARN`. Adding the env var alone is not enough — you must **upload the new code** so the Lambda has the logic that uses the inference profile.

1. On your PC (PowerShell):
   ```powershell
   cd "c:\Projects\VisAI\AI for Bharath\VisAi Pro\backend"
   npm run build
   Compress-Archive -Path dist, node_modules -DestinationPath lambda.zip -Force
   ```
2. In **AWS Console** → **Lambda** → **visai-inspect** → **Code** tab → **Upload from** → **.zip file** → select `backend\lambda.zip` → **Save**.
3. Run inspection again. In CloudWatch Logs for visai-inspect you should see a line like `Using: inference profile ARN` when the new code runs.

---

## Option 1: Change the model in Lambda (when direct model ID is allowed)

If the Lambda reads the model from an environment variable, you can fix it from the AWS Console only.

1. Open **AWS Console** → **Lambda** → select **visai-inspect**.
2. Go to **Configuration** → **Environment variables** → **Edit**.
3. **Either:**
   - Set **VISION_MODEL_ID** or **BEDROCK_VISION_MODEL_ID** = `us.anthropic.claude-3-5-sonnet-20241022-v2:0`  
     (and remove or change **BEDROCK_MODEL_ID** if it is set to `amazon.nova-pro-v1:0`),  
   **or**
   - Delete **BEDROCK_MODEL_ID** and **BEDROCK_VISION_MODEL_ID** so the function uses its default (if the deployed code has a Claude default).
4. **Save**.
5. Run inspection again from the app.

If the deployed code still uses Nova after this, use Option 2 to deploy the updated code.

---

## Option 2: Upload new code (zip) from the AWS Console

This deploys the backend from this repo, which always uses Claude for inspection (no Nova).

### Step 1: Build and zip on your PC

In PowerShell, from the project folder:

```powershell
cd "c:\Projects\VisAI\AI for Bharath\VisAi Pro\backend"
npm run build
Compress-Archive -Path dist, node_modules -DestinationPath lambda.zip -Force
```

You should see `lambda.zip` in the `backend` folder (about 8 MB).

### Step 2: Upload in AWS Console

1. Open **AWS Console** → **Lambda** → **visai-inspect**.
2. On the **Code** tab, click **Upload from** → **.zip file**.
3. Choose **Upload** and select `backend\lambda.zip`.
4. Click **Save**.
5. Confirm **Runtime** is **Node.js 20.x** and **Handler** is **dist/index.handler** (Configuration → General configuration → Edit if needed).
6. Run inspection again from the app.

---

## After fixing

- **Option 1:** Only the model used by the current code changes (to Claude if the code respects the env var).
- **Option 2:** The Lambda runs the repo code, which uses **Claude 3.5 Sonnet** for inspection and logs Component ID and image name.

Ensure **Claude 3.5 Sonnet** is enabled in **Bedrock** for your account and region (e.g. **ap-south-1**): AWS Console → Bedrock → Model access (or Get started) → enable the model if needed.

---

## Summary

| Error says… | Do this |
|-------------|--------|
| "…with on-demand throughput isn't supported. Retry with… inference profile" | **Option 0:** Create inference profile in Bedrock, set `BEDROCK_INFERENCE_PROFILE_ARN` on Lambda, redeploy backend. |
| Nova not supported, direct model ID allowed | Option 1 (env var) or Option 2 (upload zip). |
