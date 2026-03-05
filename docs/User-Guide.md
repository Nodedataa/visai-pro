# VisAi Pro – User Guide

**VisAi Pro** is a web application for **engineering inspection**. You capture or upload a photo of a component, and the app runs an AI-powered inspection to report **PASS** or **FAIL** and list any defects (e.g. crack, dent, leak, corrosion).

---

## 1. Accessing the application

- **Web address:** Open your browser and go to **https://nodedataa.in/VisAipro/** (or the URL your organization has provided).
- **Devices:** Use a desktop, laptop, tablet, or mobile phone with a modern browser (Chrome, Edge, Safari, Firefox).
- **Mobile:** On phones, the app works in the browser; allow **camera** and **photo library** access when prompted for full functionality.

---

## 2. Overview: Capture → Upload → Inspect

The app has three main steps:

1. **Capture** – Get a photo (camera or file).
2. **Preview** – Review the image, add an optional Component ID, then start inspection.
3. **Report** – View the result (PASS/FAIL), summary, and list of defects.

The tagline **Capture → Upload → Inspect** reflects this flow.

---

## 3. Step-by-step usage

### Step 1: Capture a photo

On the first screen you can get a photo in two ways.

#### Option A: Use the camera

1. Tap or click **Open camera**.
2. Allow camera access when the browser asks.
3. On mobile, the **back camera** is used by default (for photographing components). To use the **front camera**, tap **Switch camera** after the camera is open.
4. Position the component in the frame, then tap or click **Capture photo**.

#### Option B: Choose an existing photo

1. Tap or click **Choose file**.
2. Select an image from your device (photo gallery, folder, etc.).
3. Supported formats: common image types (e.g. JPEG, PNG).

After capture or selection, you move to the **Preview** step.

---

### Step 2: Preview and run inspection

1. **Preview** – You see the image that will be sent for inspection.
2. **Component ID** (optional) – You can enter an identifier (e.g. `WIDGET-001`) in the **Component ID** field. This helps you match the report to a specific part. You can leave it blank.
3. Tap or click **Upload & analyze** to start the inspection.

You will see a short “Uploading…” and “Running VisAi inspection…” message while the app uploads the image and runs the AI inspection.

---

### Step 3: View the inspection report

When the inspection finishes, the **Inspection report** screen shows:

| Section | What it shows |
|--------|----------------|
| **Component ID** | The ID you entered (if any). |
| **Image** | The photo you submitted, with defect labels overlaid if any defects were found. |
| **Verdict** | **PASS** (green) or **FAIL** (red). |
| **Summary** | A short text summary of the inspection result. |
| **Defects** | A list of defects (e.g. crack, dent, leak, corrosion) with **type**, **severity** (low/medium/high), and **location** when available. |
| **Footer** | Optional metadata (e.g. inspection time). |

- If the result is **PASS** and no defects are listed, you’ll see a message like “No defects found.”
- **Technical details (raw response)** – You can expand this to see the full technical response; useful for support or debugging.

To run another inspection, tap or click **New inspection**. You will return to the capture step.

---

## 4. Buttons and actions – quick reference

| Button / control | When it appears | What it does |
|------------------|-----------------|--------------|
| **Open camera** | Capture step | Opens the device camera (back camera on mobile by default). |
| **Switch camera** | Capture step (after camera is on) | Switches between front and back camera. |
| **Capture photo** | Capture step (after camera is on) | Takes a photo from the camera. |
| **Choose file** | Capture step | Opens file picker to select an image. |
| **New capture** | Preview step | Discards current image and returns to capture. |
| **Upload & analyze** | Preview step | Uploads the image and runs the inspection. |
| **New inspection** | Report step | Starts over from the capture step. |

---

## 5. Tips for best results

- **Lighting** – Capture the component in clear, even light so the image is not too dark or overexposed.
- **Framing** – Keep the component well within the frame and avoid heavy shadows or obstructions.
- **Stability** – On mobile, hold the device steady when capturing to avoid blur.
- **Component ID** – Filling in Component ID helps when you have many inspections to track.

---

## 6. Common issues and what to do

| Issue | What to try |
|-------|-------------|
| **Camera does not open** | Allow camera permission in the browser (or device settings for the browser). Reload the page and try again. |
| **“Choose file” does nothing** | Make sure you are selecting an image file (e.g. .jpg, .png). Try a different image or browser. |
| **Upload or inspection fails** | Check your internet connection. If the error persists, your organization may need to check the inspection service (API/CORS). Contact your IT or admin. |
| **Report shows an error message** | Read the message on screen. For “CORS” or “Failed to fetch,” the server may be misconfigured; contact your admin. For “Internal Server Error,” the inspection service may be down or overloaded; try again later. |
| **Wrong camera (e.g. want back camera)** | After opening the camera, use **Switch camera** to toggle between front and back. |

---

## 7. Privacy and data

- The image you capture or select is **uploaded to the inspection service** to run the AI analysis.
- Use of the app is subject to your organization’s policies and the hosting site’s terms and privacy notice.

---

## 8. Support

- For **access or login** issues: contact your organization’s IT or the person who gave you the app link.
- For **inspection errors** (e.g. upload failure, server errors): contact your admin; they may need to check the API, CORS, and inspection backend (e.g. AWS Lambda, S3).
- **Product:** VisAi Pro · **Copyrights © 2026 – Nodedataa Technology Services. All Rights Reserved.**

---

## Summary

1. Open **https://nodedataa.in/VisAipro/** (or your organization’s URL).
2. **Capture** a photo (camera or choose file); use **Switch camera** on mobile if needed.
3. On **Preview**, optionally enter **Component ID**, then tap **Upload & analyze**.
4. On the **Report**, check **PASS/FAIL**, **Summary**, and **Defects**.
5. Use **New inspection** to run another check.

For deployment or technical setup, see **Deploy-cPanel-VisAipro.md** and **CORS-setup.md** in the docs folder.
