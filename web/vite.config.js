import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

// In development, requests to /api are forwarded to the Express server.
// The API's address is taken from VITE_API_PROXY in web/.env if set, otherwise from PORT in api/.env,
// so web/.env is optional.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiEnv = loadEnv(mode, fileURLToPath(new URL("../api", import.meta.url)), "");
  const target = env.VITE_API_PROXY || `http://127.0.0.1:${apiEnv.PORT || 5000}`;
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: { "/api": target },
    },
  };
});
