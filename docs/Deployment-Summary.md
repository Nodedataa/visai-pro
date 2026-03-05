# VisAi Pro – Deployment Summary (Web)

Quick reference for deploying the **web app** to cPanel. All features (camera, upload, inspection) work in the browser.

---

## Setup before building

| Step | Action |
|------|--------|
| **Logos** | Put `VisAI.gif` and `Visai_logo.png` in **`frontend/public/logo/`** |
| **API URL** | In **`frontend/.env`** set: `VITE_API_BASE_URL=https://YOUR-API-ID.execute-api.ap-south-1.amazonaws.com` (no trailing slash) |
| **CORS** | Enable CORS on API Gateway (e.g. run `scripts/enable-http-api-cors.ps1` or set in console with `AllowOrigins=*`) |

---

## Web (cPanel) – https://nodedataa.in/VisAipro

**Target:** `public_html/VisAipro` (e.g. `home/wwwnoded/public_html/VisAipro`)

| Step | Command / action |
|------|-------------------|
| 1 | `cd frontend` → `npm install` (or `npm ci`) → **`npm run build:deploy`** |
| 2 | Upload **contents** of **`frontend/dist/`** to **`public_html/VisAipro/`** (index.html, `assets/`, `logo/`) |
| 3 | Copy **`docs/VisAipro-.htaccess`** into `VisAipro/` and rename to **`.htaccess`** |
| 4 | Open **https://nodedataa.in/VisAipro/** and test |

**Redeploy:** Run `npm run build:deploy`, then overwrite contents of `public_html/VisAipro/` with new `frontend/dist/` contents.

---

## Build command

| Target | Command | Output |
|--------|--------|--------|
| **Web (cPanel)** | `npm run build:deploy` | `frontend/dist/` → upload to `public_html/VisAipro/` |

---

## Full guides

- **Web:** `docs/Deploy-cPanel-VisAipro.md`
- **CORS:** `docs/CORS-setup.md`
