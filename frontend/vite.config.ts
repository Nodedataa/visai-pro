import path from "path";
import { fileURLToPath } from "url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, "");
  const apiBase = env.VITE_API_BASE_URL?.trim() || "";
  const validBase =
    apiBase &&
    !apiBase.includes("YOUR-API-ID") &&
    !apiBase.includes("REPLACE");

  if (mode === "development") {
    if (validBase) {
      console.log("[Vite] API proxy enabled: /api/* ->", apiBase);
    } else {
      console.warn("[Vite] API proxy disabled. Set VITE_API_BASE_URL in frontend/.env and restart.");
    }
  }

  return {
    plugins: [react()],
    server: {
      port: 3000,
      proxy: validBase
        ? {
            "/api": {
              target: apiBase.replace(/\/$/, ""),
              changeOrigin: true,
              rewrite: (path) => path.replace(/^\/api/, ""),
              secure: true,
              timeout: 60000,
              configure: (proxy) => {
                proxy.on("error", (err, req, _res) => {
                  console.warn("[Vite proxy] API request failed:", err.message, "for", req.method, req.url);
                });
                proxy.on("proxyReq", (_proxyReq, req) => {
                  console.log("[Vite proxy]", req.method, req.url, "->", apiBase + req.url?.replace(/^\/api/, ""));
                });
                proxy.on("proxyRes", (proxyRes, req) => {
                  console.log("[Vite proxy]", proxyRes.statusCode, req.method, req.url);
                });
              },
            },
          }
        : undefined,
    },
  };
});
