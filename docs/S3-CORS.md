# S3 CORS for presigned upload (browser → S3)

When the app gets a presigned **uploadUrl** from **POST /get-upload-url**, it uploads the image by sending a **PUT** request from the browser directly to that S3 URL (e.g. `https://visaipro1.s3.ap-south-1.amazonaws.com/...`). The browser will block that request unless the S3 bucket allows CORS from your app’s origin.

**Use the bucket name from the error message** – e.g. if it says bucket `visai-images`, add CORS to **visai-images**; if it says `visaipro1`, add CORS to **visaipro1** (the bucket your Lambda uses for presigned URLs).

---

## Add CORS to the bucket (visaipro1, ap-south-1)

1. **S3** (region **ap-south-1**) → **Buckets** → open the bucket **visaipro1**.
2. **Permissions** tab → scroll to **Cross-origin resource sharing (CORS)** → **Edit**.
3. **Clear** any existing content and paste **exactly** one of these (straight double quotes only).

**Recommended – allow any origin** (fixes both localhost and 127.0.0.1):

```json
[{"AllowedHeaders":["*"],"AllowedMethods":["GET","PUT","HEAD"],"AllowedOrigins":["*"],"ExposeHeaders":["ETag"]}]
```

**Or** allow localhost and 127.0.0.1 only:

```json
[{"AllowedHeaders":["*"],"AllowedMethods":["GET","PUT","HEAD"],"AllowedOrigins":["http://localhost:3000","http://127.0.0.1:3000"],"ExposeHeaders":["ETag"]}]
```

4. **Save changes**. Wait a few seconds, then hard refresh the app (Ctrl+Shift+R) and try **Upload & analyse** again.

**Option: Set CORS via AWS CLI** (use the bucket name from the error message):

```bash
aws s3api put-bucket-cors --bucket BUCKET_NAME --cors-configuration '{"CORSRules":[{"AllowedHeaders":["*"],"AllowedMethods":["GET","PUT","HEAD"],"AllowedOrigins":["*"],"ExposeHeaders":["ETag"]}]}' --region ap-south-1
```

Replace `BUCKET_NAME` with the bucket in the error (e.g. `visaipro1` or `visai-images`).

No bucket policy change is required for CORS; the presigned URL already grants upload permission. CORS only controls whether the browser allows the request from your origin. Your bucket: **visaipro1**, region: **ap-south-1**.

---

## Still blocked?

- **Origin mismatch** – If you open the app as `http://127.0.0.1:3000`, use the config with both origins above, or use `"AllowedOrigins":["*"]`.
- **Confirm CORS** – In S3, Permissions → CORS: the box should show the JSON you pasted. If it’s empty or different, paste again and Save.
- **Browser cache** – Hard refresh (Ctrl+Shift+R) or try in an incognito/private window.
- **DevTools** – F12 → Network → trigger Upload & analyse → click the **red** (failed) request to the `visaipro1.s3...` URL → check **Headers**: Request URL, Request Method (PUT), and the error. If it says “CORS”, the response should list `Access-Control-Allow-Origin`; if that’s missing, S3 didn’t apply CORS (wrong bucket or config).

---

## S3 returns 403 on PUT

If CORS is fixed but you get **S3 upload returned 403**, the presigned URL is being rejected. Common causes:

1. **Content-Type mismatch** – The presigned URL is signed with a specific **Content-Type** (e.g. `image/jpeg`). The app sends that same type; if your Lambda signs the URL with a different type or without `ContentType`, S3 returns 403. When generating the presigned URL in the Lambda, use the **same** `ContentType` (and optionally `ContentLength`) that the client will send in the PUT request (from the `/get-upload-url` request body).
2. **Wrong method** – The URL must be generated for **PUT** (e.g. `getSignedUrl('putObject', ...)` or equivalent), not GET.
3. **Lambda permissions** – The Lambda that generates the presigned URL must have **s3:PutObject** (and **s3:GetObject** if needed) on the bucket. Attach a policy to the Lambda’s role that allows `s3:PutObject` and `s3:GetObject` on `arn:aws:s3:::BUCKET_NAME/*`.
4. **Expired URL** – Presigned URLs expire (e.g. after 5–15 minutes). If the user waits too long before clicking Upload, request a fresh URL.

---

## Verify

After saving CORS, run **Upload & analyse** again. The browser should be able to **PUT** the image to the presigned URL and then call **/inspect**.
