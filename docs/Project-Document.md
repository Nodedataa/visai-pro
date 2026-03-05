# VisAi Pro – Project Document

**Document version:** 1.0  
**Last updated:** 2026  
**Product:** VisAi Pro – Engineering Inspection  
**Vendor:** Nodedataa Technology Services  

---

## 1. Introduction

### 1.1 Purpose

**VisAi Pro** is a web-based application for **automated visual inspection of engineering components**. Users capture or upload a photo of a component; the system uploads the image to cloud storage, runs an AI-powered vision inspection (Amazon Bedrock – Nova Pro), and returns a structured report with **PASS/FAIL** verdict and a list of defects (e.g. crack, dent, leak, corrosion) with severity and location.

This project document describes the project’s goals, scope, architecture, technology stack, features, and deployment for stakeholders and technical teams.

### 1.2 Scope

| In scope | Out of scope |
|----------|--------------|
| Web application (capture, upload, inspect, report) | Native mobile apps (iOS/Android) |
| Integration with AWS (S3, API Gateway, Lambda, Bedrock) | User authentication / login (current app is open access) |
| Deployment to cPanel (https://nodedataa.in/VisAipro) | On-premises deployment or other clouds |
| Defect types: crack, dent, leak, corrosion | Custom defect taxonomies or other AI models |
| Single inspection flow per session | Batch upload, history, or dashboard |

---

## 2. Goals and Objectives

- **Primary:** Enable inspectors or engineers to quickly get an AI-based pass/fail and defect list for a component image via a simple web flow (capture → upload → inspect → report).
- **Secondary:** Use managed AWS services (Lambda, S3, Bedrock) for scalability and minimal server management; host the frontend on existing cPanel for low-cost web deployment.

---

## 3. Architecture Overview

### 3.1 High-level flow

```
[User Browser]  →  [Web App (React/Vite)]
                          │
                          ├─ POST /get-upload-url  →  [API Gateway]  →  [get-upload-url Lambda]
                          │                                                      │
                          │                                              Returns presigned S3 PUT URL
                          │
                          ├─ PUT (image binary)   →  [S3 Bucket]  (inspections/...)
                          │
                          ├─ POST /inspect        →  [API Gateway]  →  [visai-inspect Lambda]
                          │                                                      │
                          │                                              Reads image from S3
                          │                                              Calls Bedrock (Nova Pro)
                          │                                              Returns JSON report
                          │
                          └─ [Report displayed: PASS/FAIL, summary, defects]
```

### 3.2 Components

| Component | Description |
|-----------|-------------|
| **Frontend** | Single-page React app (Vite). Capture/choose image, optional Component ID, upload to S3 via presigned URL, call /inspect, display report. |
| **API Gateway** | HTTP API (e.g. AWS API Gateway v2). Exposes POST /get-upload-url and POST /inspect. Handles CORS. |
| **get-upload-url Lambda** | Returns a presigned S3 PUT URL and the object key (e.g. inspections/filename.jpg). Frontend uploads the image binary to that URL. |
| **S3 Bucket** | Stores uploaded images under prefix inspections/. visai-inspect reads the image from S3 by key. |
| **visai-inspect Lambda** | Receives componentId, imageS3Key (and optional imageName). Loads image from S3, calls Bedrock (Nova Pro) with a structured prompt, parses JSON response, returns inspection result (passFail, defects, reportText, metadata). |
| **Amazon Bedrock (Nova Pro)** | Vision model used for defect detection. Can be configured via model ID or inference profile ARN. |

### 3.3 Data flow (simplified)

1. User captures/selects image in the browser.
2. Frontend requests a presigned URL from the backend (POST /get-upload-url with fileName, contentType).
3. Frontend uploads the image binary to the presigned S3 URL.
4. Frontend calls POST /inspect with componentId, imageS3Key (and optional imageName).
5. visai-inspect loads the image from S3, sends it plus a prompt to Bedrock, and returns the parsed inspection JSON.
6. Frontend displays the report (verdict, summary, defects, optional metadata).

---

## 4. Technology Stack

### 4.1 Frontend

| Technology | Version / note |
|------------|----------------|
| React | 18.x |
| TypeScript | 5.6.x |
| Vite | 5.x (build and dev server) |
| No UI framework | Custom CSS (App.css) |

**Hosting:** Static files (HTML, JS, CSS, assets) built with `npm run build:deploy` (base path /VisAipro/) and deployed to cPanel at https://nodedataa.in/VisAipro.

### 4.2 Backend (AWS)

| Service | Use |
|---------|-----|
| **Lambda** | Node.js 20+, ES modules. Two handlers: get-upload-url (presigned S3), visai-inspect (S3 + Bedrock). |
| **API Gateway** | HTTP API; routes POST /get-upload-url and POST /inspect to the respective Lambdas. |
| **S3** | One bucket; images stored under inspections/. CORS and bucket policy for presigned PUT and Lambda read. |
| **Bedrock** | Nova Pro (us.amazon.nova-pro-v1:0 or inference profile ARN) for vision inspection. |
| **IAM** | Lambdas have roles with permissions for S3 (GetObject, PutObject) and Bedrock (InvokeModel). |

### 4.3 Backend implementation

- **Language:** TypeScript (compiled to JavaScript in dist/).
- **Key dependencies:** @aws-sdk/client-s3, @aws-sdk/s3-request-presigner, @aws-sdk/client-bedrock-runtime, aws-lambda types.
- **Handler entry:** visai-inspect: dist/index.handler; get-upload-url: dist/get-upload-url.handler (or as configured in API Gateway).

---

## 5. Main Features (Web Application)

| Feature | Description |
|---------|-------------|
| **Camera capture** | Open device camera (back by default on mobile), switch front/back, capture photo. |
| **Choose file** | Select an image from the device (e.g. gallery). |
| **Preview** | Show captured/selected image; optional Component ID (e.g. WIDGET-001). |
| **Upload & analyze** | Upload image to S3 via presigned URL, then call /inspect to run AI inspection. |
| **Inspection report** | Display PASS/FAIL, summary text, defect list (type, severity, location), and inspected image. Optional metadata (e.g. timestamp). Technical details (raw JSON) expandable. |
| **New capture / New inspection** | Return to capture or start a new inspection. |

---

## 6. Users and Audience

- **Primary users:** Inspectors or engineers who need a quick visual pass/fail and defect list for a component.
- **Access:** Web only; no login in the current scope. Anyone with the URL can use the app.
- **Devices:** Desktop, tablet, and mobile browsers (camera and file upload supported where the browser allows).

---

## 7. Deployment and Hosting

| Part | Where | How |
|------|--------|-----|
| **Web app** | https://nodedataa.in/VisAipro | cPanel: upload contents of frontend/dist/ (from npm run build:deploy) to public_html/VisAipro/; .htaccess for SPA/subpath. |
| **API** | AWS (e.g. so0lhiobu0.execute-api.ap-south-1.amazonaws.com) | API Gateway + Lambda (get-upload-url, visai-inspect); CORS enabled (e.g. AllowOrigins=*). |
| **Images** | S3 | One bucket; prefix inspections/; presigned PUT for uploads; Lambda reads by key. |
| **Inspection AI** | Bedrock (ap-south-1 or via inference profile) | Invoked from visai-inspect Lambda with image and prompt. |

---

## 8. Configuration

### 8.1 Frontend

- **frontend/.env** (build-time): `VITE_API_BASE_URL` = API Gateway base URL (no trailing slash). Used for /get-upload-url and /inspect.
- **Optional:** `VITE_DEMO_MODE=true` for local testing without calling the API.

### 8.2 Backend (Lambda environment)

| Variable | Purpose |
|----------|---------|
| VISAI_IMAGES_BUCKET (or VISAI_BUCKET) | S3 bucket name (no slash). |
| BEDROCK_INFERENCE_PROFILE_ARN (or INFERENCE_PROFILE_ARN) | Optional; Bedrock inference profile ARN for Nova Pro. |
| VISAI_VISION_MODEL_ID (or VISION_MODEL_ID) | Optional; Bedrock model ID if not using inference profile (default us.amazon.nova-pro-v1:0). |
| AWS_REGION | Optional; default ap-south-1. |

### 8.3 API Gateway / CORS

- CORS must allow the web origin (e.g. https://nodedataa.in or *). See docs/CORS-setup.md and scripts/enable-http-api-cors.ps1.

---

## 9. Documentation Index

| Document | Purpose |
|----------|---------|
| **User-Guide.md** | End-user guide: how to use the web app (capture, upload, report). |
| **Deployment-Summary.md** | Quick deployment steps for the web app (cPanel). |
| **Deploy-cPanel-VisAipro.md** | Detailed cPanel deployment (build, upload, .htaccess). |
| **CORS-setup.md** | How to enable CORS for the API (script and console). |
| **Development.md** | Local development (frontend and backend). |
| **API-Gateway-404-upload.md** | Troubleshooting 404 for /get-upload-url. |
| **API-Gateway-create-stage.md** | Creating an API stage. |
| **S3-CORS.md** | S3 bucket CORS for presigned uploads. |
| **S3-bucket-name-no-slash.md** | Bucket name format (bucket only, no path). |
| **Lambda-Internal-Server-Error.md** | Troubleshooting Lambda 5xx. |
| **Lambda-Cannot-find-module-index.md** | Handler path (e.g. dist/index.handler). |
| **Fix-Nova-Inspection-Without-CLI.md** | Using Bedrock inference profile for Nova. |

---

## 10. Glossary

| Term | Meaning |
|------|--------|
| **VisAi Pro** | This application: web-based engineering component inspection using AI. |
| **Nova Pro** | Amazon Bedrock vision model used for defect detection. |
| **Presigned URL** | Time-limited S3 URL allowing the browser to upload directly to S3 without exposing credentials. |
| **Component ID** | Optional user-entered identifier for the component (e.g. WIDGET-001). |
| **imageS3Key** | S3 object key (e.g. inspections/filename.jpg) used by /inspect to load the image. |

---

## 11. Revision History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026 | Initial project document (web-only; Android/APK removed). |

---

*Copyrights © 2026 – Nodedataa Technology Services. All Rights Reserved.*
