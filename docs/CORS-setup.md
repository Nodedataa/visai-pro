# Enable CORS for POST from your site

**When using the proxy** (`VITE_NO_PROXY` not set): the app calls `/api/*` (same origin), so CORS is not needed.  
**When using direct API calls** (`VITE_NO_PROXY=true` in `frontend/.env`) or in **production** (e.g. https://nodedataa.in/VisAipro), the API must allow CORS so the browser allows the response.

---

## API Gateway HTTP API (v2) – e.g. visai so0lhiobu0

If your invoke URL has **no stage** (e.g. `https://so0lhiobu0.../get-upload-url`) and you get **Failed to fetch** or CORS errors:

### Option A: Run the script (one command)

From project root, in a terminal where **aws** works:

```powershell
.\scripts\enable-http-api-cors.ps1
```

This runs: `aws apigatewayv2 update-api --api-id so0lhiobu0 --region ap-south-1 --cors-configuration AllowOrigins=*,AllowMethods=POST,PUT,OPTIONS,AllowHeaders=content-type,authorization`

### Option B: Console

1. **API Gateway** (region **ap-south-1**) → **APIs** → open your **HTTP API** (e.g. visai, ID so0lhiobu0).
2. Left pane → **CORS** (under "Develop").
3. Click **Configure** (or **Add**). Set:
   - **Access-Control-Allow-Origin**: `*` (or add `http://localhost:3000` for dev).
   - **Access-Control-Allow-Methods**: add **POST**, **PUT**, **OPTIONS**.
   - **Access-Control-Allow-Headers**: `content-type`, `authorization` (or `*`).
4. **Save**. No deployment needed for HTTP API CORS.
5. Try **Upload & analyse** again (hard refresh the app if needed).

---

## API Gateway REST API – Option A: Enable CORS (easiest)

1. Open **API Gateway** → your API → **Resources**.
2. Click the **/get-upload-url** resource (the resource name, not the POST method).
3. **Actions** → **Enable CORS**.
4. Set:
   - **Access-Control-Allow-Origin**: `*` or `http://localhost:3000`
   - **Access-Control-Allow-Headers**: `Content-Type,Authorization`
   - **Access-Control-Allow-Methods**: ensure **POST** and **OPTIONS** are checked.
5. Click **Enable CORS and replace existing CORS headers**.
6. Repeat steps 2–5 for the **/inspect** resource.
7. **Actions** → **Deploy API** → choose stage **prod**.
8. Try the app again.

---

## API Gateway REST API – Option B: Add OPTIONS manually

If "Enable CORS" does not work or you prefer to set it yourself:

For **each** of **/get-upload-url** and **/inspect**:

1. Click the resource → **Create Method** → select **OPTIONS** → check.
2. **Integration type**: **Mock**.
3. **Method Response**: add header `Access-Control-Allow-Origin`. Optionally add `Access-Control-Allow-Headers` and `Access-Control-Allow-Methods`.
4. **Integration Response**: open the **200** response → **Header Mappings**:
   - `Access-Control-Allow-Origin` → `'*'`
   - `Access-Control-Allow-Headers` → `'Content-Type,Authorization'`
   - `Access-Control-Allow-Methods` → `'POST,OPTIONS'`  
   (Use the **single quotes** in the value field.)
5. Save. Repeat for the other resource.
6. **Actions** → **Deploy API** → **prod**.

---

## POST must return CORS headers too

For both **POST /get-upload-url** and **POST /inspect**:

- **Integration Request** → enable **Use Lambda Proxy integration**.
- The Lambda already returns `Access-Control-Allow-Origin: *` in every response. With proxy integration, API Gateway forwards that header to the browser.

---

## Critical: Add CORS to Gateway Responses (4XX / 5XX)

If you still see "Could not reach the API" after enabling CORS on the resources, **API Gateway may be returning an error** (e.g. 403, 502) and its **Gateway Responses** do not include CORS headers by default. The browser then blocks the response.

**Do this:**

1. In API Gateway, select your API → in the left sidebar click **Gateway Responses** (under your API name, not under Resources).
2. Open **Default 4XX**:
   - Under **Response Headers**, add:
     - **Access-Control-Allow-Origin** = `'*'`
     - **Access-Control-Allow-Headers** = `'Content-Type,Authorization'`
     - **Access-Control-Allow-Methods** = `'POST,OPTIONS'`
   - (Use single quotes in the value.)
   - Save.
3. Open **Default 5XX**:
   - Add the same three headers as above.
   - Save.
4. **Actions** → **Deploy API** → **prod**.

Now any 4xx or 5xx response from API Gateway will include CORS headers and the browser won’t block the request.

---

## Check in the browser

1. Open your app, open DevTools → **Network**.
2. Click **Upload & analyse**.
3. Find the request to **get-upload-url** (or **inspect**). If it is **blocked** or shows a CORS error, the OPTIONS or POST response is still missing CORS headers — repeat the steps above and redeploy.
