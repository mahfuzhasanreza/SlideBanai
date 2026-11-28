import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
      "@shared": path.resolve(__dirname, "../shared"),
      // ../shared has no node_modules of its own; resolve its deps from here
      zod: path.resolve(__dirname, "node_modules/zod"),
    },
  },
  server: {
    fs: { allow: [".."] },
    // In development, forward API calls to the Express server.
    proxy: {
      "/api": {
        target: process.env.VITE_DEV_API_URL || "http://localhost:5000",
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
