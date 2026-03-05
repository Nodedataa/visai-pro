import { useState, useRef, useCallback, useEffect } from "react";
import type { InspectionResult, InspectError, VisionDefect, UploadResponse } from "./types";
import "./App.css";

const RAW_API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";
const API_BASE =
  RAW_API_BASE.trim() &&
  !RAW_API_BASE.includes("YOUR-API-ID") &&
  !RAW_API_BASE.includes("REPLACE")
    ? RAW_API_BASE.trim()
    : "";
/** In dev: use /api (proxy) unless VITE_NO_PROXY is set; then call API_BASE directly (needs CORS). */
const USE_PROXY =
  import.meta.env.DEV && API_BASE && import.meta.env.VITE_NO_PROXY !== "true" && import.meta.env.VITE_NO_PROXY !== "1";
const FETCH_BASE = import.meta.env.DEV && USE_PROXY ? "/api" : API_BASE.replace(/\/$/, "") || "";
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true" || import.meta.env.VITE_DEMO_MODE === "1";
/** API path: get pre-signed S3 URL. Must match API Gateway route. */
const UPLOAD_PATH = "/get-upload-url";

type Step = "capture" | "preview" | "analyzing" | "report";

function App() {
  const [step, setStep] = useState<Step>("capture");
  const [componentId, setComponentId] = useState("");
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestUrl, setRequestUrl] = useState<string | null>(null);
  const [result, setResult] = useState<InspectionResult | InspectError | null>(null);
  const [logoError, setLogoError] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [cameraFacing, setCameraFacing] = useState<"environment" | "user">("environment");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setShowSplash(false), 2000);
    return () => clearTimeout(t);
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const startCamera = useCallback(
    async (facing: "environment" | "user" = "environment") => {
      setCameraError(null);
      stopCamera();
      const getStream = async (): Promise<MediaStream> => {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === "videoinput");
        const isBack = facing === "environment";
        // Prefer by deviceId when available (more reliable on Android)
        let device = videoInputs.find((d) =>
          isBack
            ? /back|environment|rear/i.test(d.label) || (videoInputs.length === 2 && d.label.toLowerCase().includes("back"))
            : /front|user|selfie/i.test(d.label) || (videoInputs.length === 2 && d.label.toLowerCase().includes("front"))
        );
        if (!device && videoInputs.length >= 2) device = isBack ? videoInputs[1] : videoInputs[0];
        if (device?.deviceId) {
          try {
            return await navigator.mediaDevices.getUserMedia({
              video: { deviceId: { exact: device.deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } },
              audio: false,
            });
          } catch {
            // Fall through to facingMode
          }
        }
        try {
          return await navigator.mediaDevices.getUserMedia({
            video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          });
        } catch {
          return await navigator.mediaDevices.getUserMedia({
            video: { facingMode: facing },
            audio: false,
          });
        }
      };
      try {
        const stream = await getStream();
        streamRef.current = stream;
        setCameraFacing(facing);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Camera access failed";
        setCameraError(msg);
      }
    },
    [stopCamera]
  );

  const switchCamera = useCallback(() => {
    const next = cameraFacing === "environment" ? "user" : "environment";
    startCamera(next);
  }, [cameraFacing, startCamera]);

  const captureFromVideo = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !streamRef.current) return;
    // Wait for video to have valid dimensions (back camera on Android can be 0 initially)
    const waitForVideoReady = (): Promise<void> => {
      if (video.videoWidth > 0 && video.videoHeight > 0) return Promise.resolve();
      return new Promise((resolve) => {
        const onReady = () => {
          if (video.videoWidth > 0 && video.videoHeight > 0) {
            video.removeEventListener("loadeddata", onReady);
            video.removeEventListener("playing", onReady);
            resolve();
          }
        };
        video.addEventListener("loadeddata", onReady);
        video.addEventListener("playing", onReady);
        // Timeout in case events don't fire (e.g. some WebViews)
        setTimeout(() => resolve(), 500);
      });
    };
    await waitForVideoReady();
    if (video.videoWidth === 0 || video.videoHeight === 0) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    stopCamera();
    setCapturedDataUrl(dataUrl);
    setStep("preview");
  }, [stopCamera]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCapturedDataUrl(reader.result as string);
      setStep("preview");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }, []);

  const dataUrlToBase64 = (dataUrl: string): string => {
    const i = dataUrl.indexOf(",");
    return i >= 0 ? dataUrl.slice(i + 1) : dataUrl;
  };

  const runInspection = async () => {
    if (!FETCH_BASE && !DEMO_MODE) {
      setError(
        "Set VITE_API_BASE_URL in frontend/.env to your API base URL, then restart: npm run dev"
      );
      setRequestUrl(null);
      return;
    }
    if (!capturedDataUrl) return;
    setError(null);
    setRequestUrl(null);
    setResult(null);
    setLoading(true);
    setStep("analyzing");
    const base = FETCH_BASE;

    if (DEMO_MODE) {
      await new Promise((r) => setTimeout(r, 1500));
      setResult({
        passFail: "PASS",
        defects: [],
        reportText: "Demo mode: no API called. Set VITE_API_BASE_URL and remove VITE_DEMO_MODE to use the real backend.",
      });
      setStep("report");
      setLoading(false);
      return;
    }

    try {
      const base64 = dataUrlToBase64(capturedDataUrl);
      const isPng = capturedDataUrl.startsWith("data:image/png");
      const blob = await (await fetch(capturedDataUrl)).blob();
      const contentType = blob.type || (isPng ? "image/png" : "image/jpeg");
      const ext = isPng ? "png" : "jpg";
      const fileName = `${componentId.trim() || "capture"}-${Date.now()}.${ext}`.replace(/[^a-zA-Z0-9._-]/g, "_");
      const uploadUrl = base ? `${base}${UPLOAD_PATH}` : `/api${UPLOAD_PATH}`;
      setRequestUrl(API_BASE ? `${API_BASE.replace(/\/$/, "")}${UPLOAD_PATH}` : uploadUrl);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90000);
      let uploadRes: Response;
      try {
        uploadRes = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: base64,
            contentType,
            fileName,
            imageName: fileName,
          }),
          signal: controller.signal,
        });
      } catch (fetchErr) {
        clearTimeout(timeoutId);
        if (fetchErr instanceof Error && fetchErr.name === "AbortError") {
          throw new Error("Request timed out (90s). Check network or try VITE_NO_PROXY=true and enable CORS.");
        }
        throw fetchErr;
      }
      clearTimeout(timeoutId);
      const uploadText = await uploadRes.text();
      if (!uploadRes.ok) {
        let uploadErr: { error?: string; details?: string } = { error: `Upload ${uploadRes.status}` };
        try {
          if (uploadText) uploadErr = JSON.parse(uploadText);
        } catch {
          uploadErr.details = uploadText.slice(0, 200);
        }
        throw new Error(uploadErr.details ?? uploadErr.error ?? `Upload ${uploadRes.status}`);
      }
      let uploadData: UploadResponse;
      try {
        uploadData = JSON.parse(uploadText) as UploadResponse;
      } catch {
        throw new Error("Invalid response from upload endpoint");
      }
      let imageS3Key = uploadData?.imageS3Key ?? uploadData?.key;
      if (uploadData?.uploadUrl) {
        const s3Url = uploadData.uploadUrl;
        const bucketFromUrl = s3Url.match(/https?:\/\/([^.]+)\.s3\.([^.]+)\.amazonaws\.com/);
        const bucketName = bucketFromUrl ? bucketFromUrl[1] : "visaipro1";
        const regionFromUrl = bucketFromUrl ? bucketFromUrl[2] : "ap-south-1";
        try {
          const putRes = await fetch(s3Url, {
            method: "PUT",
            headers: { "Content-Type": contentType },
            body: blob,
          });
          if (!putRes.ok) {
            if (putRes.status === 403) {
              throw new Error(
                "S3 upload 403 Forbidden. The presigned URL may be invalid or expired, or the Lambda must sign the URL with the same Content-Type the app sends (image/jpeg/image/png). Ensure the Lambda has s3:PutObject on the bucket and generates a PUT presigned URL. See docs/S3-CORS.md"
              );
            }
            throw new Error("S3 upload returned " + putRes.status);
          }
          imageS3Key = imageS3Key ?? uploadData.key;
        } catch (s3Err) {
          const s3Msg = s3Err instanceof Error ? s3Err.message : "S3 upload failed";
          if (s3Msg === "Failed to fetch" || s3Msg.includes("fetch")) {
            throw new Error(
              `Cannot upload image to S3 (blocked or network). Add CORS to the S3 bucket "${bucketName}" (region ${regionFromUrl}): Permissions → CORS → paste the JSON from docs/S3-CORS.md. The presigned URL points to bucket "${bucketName}".`
            );
          }
          throw s3Err;
        }
      }
      if (!imageS3Key) throw new Error("No imageS3Key or key in upload response. /get-upload-url should return { imageS3Key } or { uploadUrl, key }.");

      // POST /inspect: componentId = Component ID text box; imageS3Key = key from upload; imageName = filename (required by API)
      const imageName = imageS3Key.split("/").pop() ?? imageS3Key;
      const inspectUrl = API_BASE ? `${API_BASE.replace(/\/$/, "")}/inspect` : `${base}/inspect`;
      setRequestUrl(inspectUrl);
      const inspectRes = await fetch(`${base}/inspect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          componentId: componentId.trim() || "*",
          imageS3Key,
          imageName,
        }),
      });
      const inspectText = await inspectRes.text();
      if (!inspectText.trim()) {
        setError(inspectRes.ok ? "Empty response" : `HTTP ${inspectRes.status}`);
        setStep("preview");
        return;
      }
      let data: InspectionResult | InspectError;
      try {
        data = JSON.parse(inspectText);
      } catch {
        setError(
          !inspectRes.ok
            ? `HTTP ${inspectRes.status}: ${inspectText.slice(0, 300)}${inspectText.length > 300 ? "…" : ""}`
            : "Invalid JSON from server"
        );
        setResult({ error: "Invalid JSON", details: inspectText.slice(0, 500) });
        setStep("report");
        return;
      }
      if (!inspectRes.ok) {
        const err = data as InspectError;
        setError(err.message ?? err.error ?? err.details ?? `HTTP ${inspectRes.status}`);
        setResult(data as InspectError);
      } else {
        setError(null);
        setResult(data as InspectionResult);
      }
      setStep("report");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Request failed";
      const isNetworkError =
        msg === "Failed to fetch" ||
        msg === "NetworkError when attempting to fetch resource." ||
        (err instanceof TypeError && msg.includes("fetch"));
      const usedPlaceholderUrl = RAW_API_BASE.includes("abc123xyz");
      const usingProxy = import.meta.env.DEV && FETCH_BASE === "/api";
      if (usedPlaceholderUrl && (isNetworkError || msg.includes("ENOTFOUND"))) {
        setError(
          "Replace the placeholder API URL with your real one. In frontend/.env set VITE_API_BASE_URL to your actual Invoke URL from AWS: API Gateway → your API → Stages → prod → Invoke URL (e.g. https://YOUR-REAL-ID.execute-api.ap-south-1.amazonaws.com/prod). Do not use abc123xyz — it is not a real host."
        );
      } else if (isNetworkError) {
        const proxyHint = usingProxy
          ? " (1) Run npm run dev from the frontend folder. (2) If it still fails, set VITE_NO_PROXY=true in frontend/.env and run scripts/enable-http-api-cors.ps1, then restart."
          : " Run scripts/enable-http-api-cors.ps1 or enable CORS in API Gateway console (docs/CORS-setup.md).";
        setError("Request failed: " + msg + ". " + proxyHint);
      } else {
        setError(msg);
      }
      setStep("preview");
    } finally {
      setLoading(false);
    }
  };

  const resetFlow = () => {
    setCapturedDataUrl(null);
    setStep("capture");
    setResult(null);
    setError(null);
    setRequestUrl(null);
  };

  const isVisionResult = (r: InspectionResult | InspectError): r is InspectionResult & { defects: VisionDefect[] } =>
    Array.isArray(r.defects) && r.defects.length > 0 && typeof r.defects[0] === "object" && r.defects[0] !== null && "type" in (r.defects[0] as VisionDefect);

  if (showSplash) {
    return (
      <div className="splash" aria-label="Loading">
        <img src={`${import.meta.env.BASE_URL}logo/VisAI.gif`} alt="VisAi" className="splash-gif" />
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-brand">
          {logoError ? (
            <h1 className="header-title">VisAi</h1>
          ) : (
            <img
              src={`${import.meta.env.BASE_URL}logo/Visai_logo.png`}
              alt="VisAi"
              className="header-logo"
              onError={() => setLogoError(true)}
            />
          )}
          <span className="header-pro">pro</span>
        </div>
        <p className="header-subtitle">Engineering Inspection</p>
        <p className="tagline">Capture → Upload → Inspect</p>
      </header>

      {step === "capture" && (
        <section className="panel capture-panel">
          <p className="hint">Use camera or choose a photo to inspect.</p>
          <div className="video-wrap">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="camera-video"
            />
          </div>
          {cameraError && <div className="error-box" role="alert">{cameraError}</div>}
          <div className="button-row">
            <button type="button" className="button button-secondary" onClick={() => startCamera("environment")}>
              Open camera
            </button>
            {streamRef.current && (
              <button type="button" className="button button-secondary" onClick={switchCamera} aria-label="Switch between front and back camera">
                Switch camera
              </button>
            )}
            <button type="button" className="button" onClick={captureFromVideo} disabled={!streamRef.current}>
              Capture photo
            </button>
            <label className="button button-secondary file-label">
              Choose file
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileSelect}
                className="file-input"
              />
            </label>
          </div>
        </section>
      )}

      {step === "preview" && capturedDataUrl && (
        <section className="panel">
          <p className="hint">Preview and enter component ID, then run inspection.</p>
          {!API_BASE && !DEMO_MODE && (
            <div className="error-box" role="alert">
              Set <strong>VITE_API_BASE_URL</strong> in <code>frontend/.env</code> to your API base
              URL, then restart <code>npm run dev</code>. Or set <strong>VITE_DEMO_MODE=true</strong> to
              try the flow without an API.
            </div>
          )}
          {DEMO_MODE && (
            <div className="demo-banner" role="status">
              Demo mode — no API calls. Set <code>VITE_API_BASE_URL</code> and remove{" "}
              <code>VITE_DEMO_MODE</code> to use the real backend.
            </div>
          )}
          <div className="preview-wrap">
            <img src={capturedDataUrl} alt="Captured" className="preview-img" />
          </div>
          <label className="label">
            Component ID
            <input
              type="text"
              value={componentId}
              onChange={(e) => setComponentId(e.target.value)}
              placeholder="e.g. WIDGET-001"
              className="input"
              disabled={loading}
            />
          </label>
          {error && (
            <div className="error-box" role="alert">
              {error}
              {requestUrl && (
                <p className="error-url">
                  Tried: <a href={requestUrl} target="_blank" rel="noopener noreferrer">{requestUrl}</a>
                  <br />
                  <span className="error-tip">
                    {error?.includes("404")
                      ? "404 = API Gateway has no route for POST /get-upload-url. From project root (with AWS CLI): run .\\scripts\\add-http-api-routes.ps1 (defaults: ApiId so0lhiobu0, region ap-south-1). If your API uses a stage (e.g. /prod), set VITE_API_BASE_URL to include it: .../prod. See docs/API-Gateway-404-upload.md"
                      : error?.includes("S3") || error?.includes("presigned")
                        ? "Add CORS to the S3 bucket shown in the error above (Permissions → CORS). Use AllowOrigins [\"*\"] and AllowedMethods including PUT. See docs/S3-CORS.md"
                        : import.meta.env.DEV && FETCH_BASE === "/api"
                          ? "Using dev proxy. If the API is reachable but this fails, the upload to S3 is likely blocked: add CORS to the S3 bucket (docs/S3-CORS.md). Else run npm run dev from frontend folder or try VITE_NO_PROXY=true + scripts/enable-http-api-cors.ps1."
                          : "Direct API call: CORS required. Run scripts/enable-http-api-cors.ps1 or see docs/CORS-setup.md."}
                  </span>
                </p>
              )}
            </div>
          )}
          <div className="button-row">
            <button type="button" className="button button-secondary" onClick={resetFlow}>
              New capture
            </button>
            <button type="button" className="button" onClick={runInspection} disabled={loading}>
              Upload & analyze
            </button>
          </div>
        </section>
      )}

      {step === "analyzing" && (
        <section className="panel analyzing-panel">
          <div className="spinner" aria-hidden />
          <p className="analyzing-text">Uploading…</p>
          <p className="analyzing-text">Running VisAi inspection…</p>
        </section>
      )}

      {step === "report" && result && (
        <section className="panel report-panel">
          <h2 className="report-title">Inspection report</h2>
          {error && (
            <div className="error-box" role="alert">
              {error}
              {requestUrl && (
                <p className="error-url">
                  Tried: <a href={requestUrl} target="_blank" rel="noopener noreferrer">{requestUrl}</a>
                </p>
              )}
              {"resolution" in result && result.resolution && (
                <p className="error-tip" style={{ marginTop: 12, whiteSpace: "pre-wrap" }}>{result.resolution}</p>
              )}
              {"hint" in result && result.hint && (
                <p className="error-tip" style={{ marginTop: 12, whiteSpace: "pre-wrap" }}>{result.hint}</p>
              )}
              {error === "Internal Server Error" && !("hint" in result && result.hint) && (
                <p className="error-tip" style={{ marginTop: 12 }}>Check CloudWatch Logs for the visai-inspect Lambda. Common causes: timeout, out of memory, missing env vars (VISAI_IMAGES_BUCKET, BEDROCK_INFERENCE_PROFILE_ARN), or Bedrock/S3 permissions.</p>
              )}
            </div>
          )}
          {!error && (() => {
            const rawInspection = "inspection" in result && result.inspection ? result.inspection : result;
            const inspection = rawInspection as InspectionResult | InspectError;
            const passFail = inspection.passFail;
            const reportText = inspection.reportText;
            const defects = inspection.defects;
            const meta =
              "metadata" in result && result.metadata != null && typeof result.metadata === "object"
                ? (result.metadata as Record<string, unknown>)
                : undefined;
            return (
              <>
                <div className="report-card">
                  {"componentId" in result && result.componentId && result.componentId !== "*" ? (
                    <div className="report-meta-row">
                      <span className="report-meta-label">Component ID</span>
                      <span className="report-meta-value">{String(result.componentId)}</span>
                    </div>
                  ) : null}
                  <div className="report-image-block">
                    {capturedDataUrl ? (
                      <>
                        <div className="report-image-wrap">
                          <img
                            src={capturedDataUrl}
                            alt="Inspected component"
                            className="report-image"
                          />
                          {defects && defects.length > 0 && isVisionResult(inspection) && (
                            <div className="report-image-defects-legend" aria-label="Defects found on this image">
                              {(defects as VisionDefect[]).map((d, i) => (
                                <span
                                  key={i}
                                  className={`defect-type defect-${d.type}`}
                                  title={`${d.type} (${d.severity}): ${d.location}`}
                                >
                                  {d.type}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </>
                    ) : null}
                  </div>
                  {passFail && (
                    <div className="report-verdict">
                      <span className={`badge badge-${String(passFail).toLowerCase()}`}>{String(passFail)}</span>
                    </div>
                  )}
                  {reportText && (
                    <div className="report-summary">
                      <h3 className="report-summary-title">Summary</h3>
                      <p className="report-text">{String(reportText)}</p>
                    </div>
                  )}
                  {defects && defects.length > 0 && (
                    <div className="defects-list report-section">
                      <h3 className="report-section-title">Defects ({defects.length})</h3>
                      {isVisionResult(inspection) ? (
                        <ul className="defects-grid">
                          {(defects as VisionDefect[]).map((d, i) => (
                            <li key={i} className="defect-card">
                              <span className={`defect-type defect-${d.type}`}>{d.type}</span>
                              <span className="defect-severity">{d.severity}</span>
                              <span className="defect-location">{d.location}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <ul className="defects-simple">
                          {(defects as string[]).map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                  {(!defects || defects.length === 0) && passFail === "PASS" && (
                    <p className="report-no-defects">No defects found.</p>
                  )}
                  {meta != null && (
                    <div className="report-footer-meta">
                      {meta["timestamp"] != null && (
                        <span>{new Date(String(meta["timestamp"])).toLocaleString()}</span>
                      )}
                      {meta["model"] != null && !String(meta["model"]).startsWith("arn:") && (
                        <span className="report-model">{String(meta["model"])}</span>
                      )}
                    </div>
                  )}
                </div>
                <details className="json-details">
                  <summary>Technical details (raw response)</summary>
                  <pre className="json-block">{JSON.stringify(result, null, 2)}</pre>
                </details>
                <button type="button" className="button" onClick={resetFlow}>
                  New inspection
                </button>
              </>
            );
          })()}
          {error && (
            <button type="button" className="button" onClick={resetFlow}>
              New inspection
            </button>
          )}
        </section>
      )}

      <footer className="footer">
        <small>Copyrights © 2026 - Nodedataa Technology Services. All Rights Reserved.</small>
      </footer>
    </div>
  );
}

export default App;
