# S3 bucket and paths: visaipro1, inspections/…

**Convention:** Use **bucket name** `visaipro1` (no slashes). Use **folder/path** `inspections/` for object keys (e.g. `inspections/component-123.jpg`).

---

# Fix: "Bucket name shouldn't contain '/', received 'visaipro1/inspections/'"

S3 **bucket names** must not contain a slash (`/`). The **object key** (path inside the bucket) is a separate parameter.

## Cause

A Lambda (e.g. **visai-get-upload-url** or **visai-inspect**) is using an env var that contains both bucket and path (e.g. `visaipro1/inspections/`) as the S3 **Bucket** parameter. That is invalid.

## Fix

### 1. visai-get-upload-url (upload URL Lambda)

- In **Lambda** → **visai-get-upload-url** → **Configuration** → **Environment variables**:
  - Set the **bucket** env var to the bucket name only: **`visaipro1`** (no slash, no path).
- In that Lambda’s **code**, build the object **key** yourself, for example:
  - `key = "inspections/" + fileName`  
  so the full key is like `inspections/component-1234567890.jpg`.
- When generating the presigned URL, pass:
  - **Bucket:** `visaipro1` (from env)
  - **Key:** `inspections/` + filename (or whatever prefix you use).

So the env should be **bucket = visaipro1**, and the key (e.g. `inspections/xyz.jpg`) must be built in code, not stored in the bucket env.

### 2. visai-inspect (inspect Lambda)

- **Option A (recommended):** Set **VISAI_IMAGES_BUCKET** to the bucket name only: **`visaipro1`**.  
  The request body already sends **imageS3Key** (e.g. `inspections/xyz.jpg`), so the inspect Lambda uses `Bucket=visaipro1`, `Key=imageS3Key`.
- **Option B:** If you keep **VISAI_IMAGES_BUCKET** as `visaipro1/inspections/`, the updated backend will split it into bucket `visaipro1` and key prefix `inspections/` and use them correctly for GetObject.

## Summary

| Env / Param   | Wrong              | Correct        |
|---------------|--------------------|----------------|
| Bucket env    | `visaipro1/inspections/` | `visaipro1`   |
| Object key    | (none)             | e.g. `inspections/filename.jpg` (built in code or from request) |

**Standard for this project:** Bucket = **visaipro1** (no slashes). Path/folder = **inspections/** for all inspection image keys.

---

## Reference implementation (get-upload-url)

The backend implements this in **`backend/src/get-upload-url.ts`**:

```ts
const BUCKET = process.env.S3_BUCKET || process.env.VISAI_IMAGES_BUCKET || 'visaipro1';  // bucket only
const PREFIX = 'inspections/';                                                          // folder path

const key = `${PREFIX}${filename}`;  // e.g. inspections/123.png

const params = {
  Bucket: BUCKET,   // IMPORTANT: no slash
  Key: key,         // path goes here
};
```

Use **Handler** `dist/get-upload-url.handler` when deploying the backend zip as the **visai-get-upload-url** Lambda. Set env **S3_BUCKET** or **VISAI_IMAGES_BUCKET** = `visaipro1`.
