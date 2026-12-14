import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// The backend URL comes from VITE_API_BASE_URL (.env.local).
export default defineConfig({
  server: { port: 5196, strictPort: true },
  preview: { port: 5196, strictPort: true },
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
} as never);
