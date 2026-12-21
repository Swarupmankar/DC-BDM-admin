import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// The browser only calls this app's own origin under /api, so the backend's
// address stays out of the bundle. Production: Vercel runs api/proxy.js for
// that path. Dev/preview: Vite proxies it here.
// BACKEND_URL has no VITE_ prefix, so it is never inlined into the bundle.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const backend = (env.BACKEND_URL || "http://localhost:3000").replace(/\/+$/, "");
  const proxy = {
    "/api": { target: backend, changeOrigin: true, rewrite: (p: string) => p.replace(/^\/api/, "") },
  };

  return {
    server: { port: 5196, strictPort: true, proxy },
    preview: { port: 5196, strictPort: true, proxy },
    plugins: [react()],
    resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
    test: { environment: "node", include: ["src/**/*.test.ts"] },
  };
}) as never;
