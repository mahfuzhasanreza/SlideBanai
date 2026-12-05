import express, { type Express } from "express";
import fs from "fs";
import path from "path";

/**
 * Logging + static file serving.
 *
 * In development the client runs its own Vite dev server
 * (`cd slide-banai-client && npm run dev`) and proxies `/api` to this server,
 * so the server only serves the API.
 *
 * In production, if the client has been built (`slide-banai-client/dist`),
 * the server also serves it so one process can host the whole app.
 */
export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

export function serveStatic(app: Express) {
  const distPath =
    process.env.CLIENT_DIST_PATH ||
    path.resolve(import.meta.dirname, "..", "slide-banai-client", "dist");

  if (!fs.existsSync(distPath)) {
    log(`No client build at ${distPath}; serving API only`);
    return;
  }

  app.use(express.static(distPath));

  // fall through to index.html for client-side routes (but not API routes)
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
