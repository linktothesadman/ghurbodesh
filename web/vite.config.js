import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// In development, requests to /api are forwarded to the Express server.
// Set VITE_API_PROXY in web/.env if the API runs on another port.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: { "/api": env.VITE_API_PROXY || "http://127.0.0.1:5000" },
    },
  };
});
