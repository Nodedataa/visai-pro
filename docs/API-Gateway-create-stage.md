# Create a stage in AWS API Gateway

A **stage** (e.g. `prod`, `dev`) is what makes your API callable. The Invoke URL includes the stage name:  
`https://YOUR-API-ID.execute-api.REGION.amazonaws.com/STAGE_NAME`

---

## Step 1: Open your API in API Gateway

1. Sign in to the **AWS Console**.
2. Go to **API Gateway** (search for it in the top search bar).
3. In the left sidebar, click **APIs**.
4. Click your API name (e.g. **VisAi**).

---

## Step 2: Deploy the API (creates or updates a stage)

1. In the left sidebar, make sure you're in **Resources** (your API’s resources and methods).
2. In the **Actions** dropdown (or the top **Deploy API** button), click **Deploy API**.
3. In the **Deploy API** dialog:
   - **Deployment stage**: Choose **\[New Stage\]** if you don’t have a stage yet, or pick an existing one (e.g. `prod`, `dev`).
   - If you chose **\[New Stage\]**:
     - **Stage name\***: e.g. `prod` or `dev` (this becomes the path in the URL).
     - **Stage description** (optional): e.g. `Production` or `Development`.
     - **Deployment description** (optional): e.g. `Initial deployment`.
   - Click **Deploy**.

---

## Step 3: Get the Invoke URL

1. After deployment, you’re on the **Stage** page (e.g. **prod**).
2. At the top you’ll see **Invoke URL**, e.g.  
   `https://so0lhiobu0.execute-api.ap-south-1.amazonaws.com/prod`
3. **Copy that URL** (no path after the stage name). That is your **API base URL** for the frontend.

---

## Step 4: Use the URL in the frontend

In **`frontend/.env`** set:

```env
VITE_API_BASE_URL=https://so0lhiobu0.execute-api.ap-south-1.amazonaws.com/prod
```

Use your real **Invoke URL** (no trailing slash). Replace `prod` with your stage name if you used something else (e.g. `dev`).

---

## Summary

| Step | Action |
|------|--------|
| 1 | API Gateway → Your API (e.g. VisAi) |
| 2 | **Deploy API** → **\[New Stage\]** or existing stage |
| 3 | Enter **Stage name** (e.g. `prod`) → **Deploy** |
| 4 | Copy **Invoke URL** → put it in `frontend/.env` as `VITE_API_BASE_URL` |

---

## Creating another stage (e.g. dev)

1. **Resources** → **Actions** → **Deploy API**.
2. **Deployment stage** → **\[New Stage\]**.
3. **Stage name**: e.g. `dev` → **Deploy**.
4. You’ll get a different Invoke URL ending in `/dev`. Use that URL when you want to call the dev stage.

Each stage has its own Invoke URL; the API ID and region stay the same, only the stage name in the path changes.
