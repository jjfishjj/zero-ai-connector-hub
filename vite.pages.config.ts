import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  root: "static-site",
  base: "./",
  publicDir: "../public",
  plugins: [react()],
  build: {
    outDir: "../pages-dist",
    emptyOutDir: true,
    rollupOptions: { input: { home: resolve("static-site/index.html"), dashboard: resolve("static-site/dashboard/index.html") } },
  },
});
