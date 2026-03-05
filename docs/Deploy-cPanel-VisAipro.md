# Deploy VisAi Pro to https://nodedataa.in/VisAipro (cPanel)

This guide covers deploying the VisAi Pro frontend to cPanel at **https://nodedataa.in/VisAipro**, using the folder **`public_html/VisAipro`** (full server path: `home/wwwnoded/public_html/VisAipro`).

---

## Prerequisites

- Node.js 18+ and npm on your build machine
- cPanel access (File Manager or FTP/SFTP)
- Logo files: `VisAI.gif` and `Visai_logo.png` in `frontend/public/logo/` (so they are included in the build)

---

## 1. Prepare logo files

Ensure the logos exist in the frontend `public` folder so they are copied into the build:

- `frontend/public/logo/VisAI.gif`
- `frontend/public/logo/Visai_logo.png`

If they are elsewhere, copy them into `frontend/public/logo/` before building.

---

## 2. Set API URL for production (optional)

The deployed app will call your API using the URL baked in at **build time**. Set it in `frontend/.env` before building:

```env
VITE_API_BASE_URL=https://YOUR-API-ID.execute-api.ap-south-1.amazonaws.com/prod
```

Use your real API Gateway Invoke URL (no trailing slash). If you build without this, the app may show “Set VITE_API_BASE_URL” or fail to reach the API.

---

## 3. Build for deployment

From the **project root** (or from `frontend`):

```bash
cd frontend
npm ci
npm run build:deploy
```

`build:deploy` runs `tsc -b && vite build --base /VisAipro/`, so all asset and HTML paths are correct for **https://nodedataa.in/VisAipro**.

Output is in **`frontend/dist/`**:

- `index.html`
- `assets/` (JS, CSS)
- `logo/` (if you put the logos in `public/logo/`)

---

## 4. Upload to cPanel

Target folder on server: **`public_html/VisAipro`** (path like `home/wwwnoded/public_html/VisAipro`).

### Option A: File Manager

1. Log in to cPanel → **File Manager**.
2. Go to **`public_html`**.
3. Create a folder **`VisAipro`** if it does not exist.
4. Open **`VisAipro`**.
5. Upload the **contents** of `frontend/dist/`:
   - Upload **`index.html`** into `VisAipro/`.
   - Upload the **`assets`** folder (with all files inside) into `VisAipro/`.
   - Upload the **`logo`** folder (with `VisAI.gif`, `Visai_logo.png`) into `VisAipro/`.
6. Add the `.htaccess` file:
   - Copy **`docs/VisAipro-.htaccess`** from the repo.
   - Upload it into **`VisAipro/`** and rename it to **`.htaccess`** (or create a new file named `.htaccess` in `VisAipro/` and paste the contents of `VisAipro-.htaccess`).

Final structure under `public_html`:

```text
public_html/
  VisAipro/
    .htaccess
    index.html
    assets/
      <hashed>.js
      <hashed>.css
    logo/
      VisAI.gif
      Visai_logo.png
```

### Option B: FTP/SFTP

1. Connect to **nodedataa.in** with your FTP/SFTP client.
2. Navigate to **`public_html/VisAipro`** (create `VisAipro` if needed).
3. Upload the contents of **`frontend/dist/`** as above (index.html, `assets/`, `logo/`).
4. Upload **`docs/VisAipro-.htaccess`** into `VisAipro/` and rename it to **`.htaccess`**.

---

## 5. Verify

- Open **https://nodedataa.in/VisAipro/** (with trailing slash).
- You can also try **https://nodedataa.in/VisAipro**; the `.htaccess` redirect should send you to **/VisAipro/**.
- Check: splash, logo, capture → upload → inspection report. Ensure the app loads and that API calls go to your configured `VITE_API_BASE_URL`.

---

## 6. Redeploying after changes

1. On your machine: `cd frontend` → `npm run build:deploy`.
2. In cPanel (or FTP), replace the contents of **`public_html/VisAipro`** with the new **`frontend/dist/`** contents (overwrite `index.html` and `assets/`; keep or update `logo/` and `.htaccess` as needed).

---

## Troubleshooting

| Issue | What to check |
|-------|----------------|
| 404 for JS/CSS | Ensure you used **`npm run build:deploy`** (base `/VisAipro/`) and uploaded **contents** of `dist/` inside `VisAipro/`. |
| Blank page | Open browser DevTools → Network: confirm assets load from `https://nodedataa.in/VisAipro/assets/...`. |
| API errors / CORS | Backend must allow origin `https://nodedataa.in`. Configure CORS on API Gateway (and Lambda if needed). |
| Logos missing | Ensure `public/logo/VisAI.gif` and `Visai_logo.png` exist before build, and that the `logo/` folder is uploaded under `VisAipro/`. |

---

## Summary

| Step | Action |
|------|--------|
| 1 | Put `VisAI.gif` and `Visai_logo.png` in `frontend/public/logo/` |
| 2 | Set `VITE_API_BASE_URL` in `frontend/.env` (production API URL) |
| 3 | Run `cd frontend && npm run build:deploy` |
| 4 | Upload contents of `frontend/dist/` to `public_html/VisAipro/` |
| 5 | Copy `docs/VisAipro-.htaccess` to `public_html/VisAipro/.htaccess` |
| 6 | Open https://nodedataa.in/VisAipro/ and test |
