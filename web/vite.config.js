import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// `npm run dev` serves the website with live reload on http://localhost:5173 and passes /api calls to the
// API on http://localhost:5000 (set VITE_API_PROXY in web/.env to use another address).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173, proxy: { "/api": env.VITE_API_PROXY || "http://127.0.0.1:5000" } },
  };
});
