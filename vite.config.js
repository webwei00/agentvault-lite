import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// AgentVault Lite console dev/build config.
export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 4314 },
  preview: { host: "127.0.0.1", port: 4414 },
  build: { target: "es2020", outDir: "dist" }
});
