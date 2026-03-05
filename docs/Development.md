# VisAi development

## No local Node/Express backend

This project **does not run a local backend server** (no Express, no server listening on a separate port for `/api/get-upload-url` or `/api/inspect`).

- **Backend** = AWS Lambda + API Gateway (deployed to AWS).
- **Frontend** = React SPA served by **Vite** when you run `npm run dev`.

## How /api/get-upload-url and /api/inspect work in dev

1. You run **`npm run dev`** from the **frontend** folder.
2. Vite starts on **port 3000** (see `frontend/vite.config.ts`).
3. The app in the browser calls **`/api/get-upload-url`** and **`/api/inspect`** (same origin as the app, so no CORS).
4. **Vite’s proxy** intercepts requests that start with **`/api`** and forwards them to **`VITE_API_BASE_URL`** from `frontend/.env`.
   - Example: `POST http://localhost:3000/api/get-upload-url` → proxied to `https://your-api.execute-api.region.amazonaws.com/prod/get-upload-url`.

So the “server” that handles `/api/get-upload-url` in dev is **the proxy** (Vite), which forwards to AWS. There is no separate Node/Express process to start.

## If you see “backend not listening” or “no /api/get-upload-url route”

Some tools or extensions expect a **local** backend (e.g. Express) listening on a port with routes like `/api/get-upload-url`. In this project:

- **Do not** start a local Express (or any other) server for the API.
- **Do** run **`npm run dev`** from **frontend** and use **http://localhost:3000**.
- **Do** set **`VITE_API_BASE_URL`** in **frontend/.env** to your API Gateway base URL.
- After changing `.env`, **restart** `npm run dev`.

Then:

- The app is served at **http://localhost:3000**.
- Requests to **/api/get-upload-url** and **/api/inspect** are proxied to AWS by Vite.
- In the terminal where `npm run dev` is running, you should see lines like:  
  `[Vite proxy] POST /api/get-upload-url -> https://.../prod/get-upload-url`

If the proxy is active, the “backend” for `/api/*` is **AWS**, not a local server. You can ignore messages that say the backend is not listening on the dev server port or that there is no `/api/get-upload-url` route on the app origin.

## Ports

- **3000** – Vite dev server (frontend + proxy). Use this to open the app.
- **5173** – Vite’s default port; this project overrides it to **3000** in `vite.config.ts`. If your app is on 5173, the same proxy applies there.

No other port is used for the API in development; the API runs on AWS.
