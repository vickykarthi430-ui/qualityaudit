import express from "express";
import { router as apiRouter } from "./routes.js";
import { startCronScheduler } from "./services/cronService.js";

const app = express();

// Express middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Standard CORS configuration
app.use((req, res, next) => {
  const allowedOrigin = process.env.ALLOWED_ORIGIN || "*";
  res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

// Register unified REST API endpoints
app.use("/api", apiRouter);

// Initialize scheduled background audits
startCronScheduler();

export default app;
