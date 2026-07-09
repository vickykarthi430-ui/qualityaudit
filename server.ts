import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import app from "./backend/src/app.ts";

const PORT = 3000;

async function startFullStackServer() {
  // Check if we are running in development or production
  if (process.env.NODE_ENV !== "production") {
    console.log("[Full-Stack Server] Launching in DEVELOPMENT mode with Vite Middleware.");
    
    // Create Vite server in middleware mode
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: false // Disable HMR to align with AI Studio instructions
      },
      appType: "spa",
    });
    
    // Use vite's connect instance as middleware
    app.use(vite.middlewares);
  } else {
    console.log("[Full-Stack Server] Launching in PRODUCTION mode serving built assets.");
    
    // Serve static files from dist directory
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    
    // Fallback all SPA routes to index.html
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Bind to 0.0.0.0 and port 3000 as requested by AI Studio guidelines
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Full-Stack Server] Live and listening on http://0.0.0.0:${PORT}`);
  });
}

startFullStackServer();
