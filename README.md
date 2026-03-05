# VisAi Pro

**Engineering inspection** – Capture or upload a component image; get an AI-powered **PASS/FAIL** report with defect list (crack, dent, leak, corrosion).

- **Web app:** https://nodedataa.in/VisAipro  
- **Stack:** React (Vite) frontend + AWS (API Gateway, Lambda, S3, Bedrock Nova Pro)  
- **Vendor:** Nodedataa Technology Services  

---

## Repository structure

```
VisAi Pro/
├── frontend/          # React + Vite web app
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.ts
├── backend/           # Lambda (get-upload-url, visai-inspect)
│   ├── src/
│   ├── package.json
│   └── tsconfig.json
├── docs/              # User guide, deployment, project doc
├── scripts/           # CORS, API routes, etc.
├── .gitignore
├── .gitlab-ci.yml     # Optional CI pipeline
└── README.md
```

---

## Prerequisites

- **Node.js** 18+ (20+ for backend)
- **npm**

---

## Clone and install

```bash
# Clone the repository (replace with your GitLab URL)
git clone https://gitlab.com/your-group/visai-pro.git
cd visai-pro

# Frontend
cd frontend
npm install

# Backend (optional, for local Lambda build)
cd ../backend
npm install
```

---

## Run locally

### Frontend (dev server)

```bash
cd frontend
cp .env.example .env
# Edit .env: set VITE_API_BASE_URL to your API Gateway URL (no trailing slash)
npm run dev
```

Open http://localhost:3000. Use **Upload & analyze** only when the API and S3/Bedrock are configured.

### Backend

Backend runs on AWS Lambda. Build locally:

```bash
cd backend
npm run build
# Deploy dist/ to Lambda (e.g. via AWS Console or SAM/Serverless)
```

---

## Build for deployment (web)

```bash
cd frontend
# Set VITE_API_BASE_URL in .env
npm run build:deploy
```

Output: `frontend/dist/` – upload contents to **public_html/VisAipro/** on cPanel. See **docs/Deploy-cPanel-VisAipro.md**.

---

## Documentation

| Document | Description |
|----------|-------------|
| [docs/User-Guide.md](docs/User-Guide.md) | End-user guide (capture, upload, report). |
| [docs/Project-Document.md](docs/Project-Document.md) | Project overview, architecture, tech stack. |
| [docs/Deployment-Summary.md](docs/Deployment-Summary.md) | Quick web deployment steps. |
| [docs/Deploy-cPanel-VisAipro.md](docs/Deploy-cPanel-VisAipro.md) | Detailed cPanel deployment. |
| [docs/CORS-setup.md](docs/CORS-setup.md) | Enable CORS for the API. |

---

## CI/CD (GitLab)

The repo includes **.gitlab-ci.yml** to build the frontend on push. Configure **Variables** in GitLab (e.g. `VITE_API_BASE_URL`) if the build needs the API URL. See the file for stages and jobs.

---

## License and copyright

Copyrights © 2026 – Nodedataa Technology Services. All Rights Reserved.
