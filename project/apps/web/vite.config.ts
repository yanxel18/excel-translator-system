import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { normalizeWebBasePath } from "./src/config/paths";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react()],
    base: normalizeWebBasePath(env.VITE_BASE_PATH),
    server: {
      proxy: {
        "/api": {
          target: env.API_PROXY_TARGET || "http://127.0.0.1:3000",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api(?=\/|$)/, env.API_BASE_PATH || "/excel-convert"),
        },
        "/preview": {
          target: env.PREVIEW_PROXY_TARGET || "http://127.0.0.1:8081",
          changeOrigin: true,
        },
        "/excel-convert-docs": {
          target: "http://127.0.0.1:3001",
          changeOrigin: true,
        },
        "/excel-converter-docs": {
          target: "http://127.0.0.1:3001",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/excel-converter-docs/, "/excel-convert-docs"),
        },
      },
    },
    build: {
      outDir: "dist",
      emptyOutDir: true,
    },
  };
});
