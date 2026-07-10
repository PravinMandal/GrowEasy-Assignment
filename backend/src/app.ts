import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import importRoutes from "./routes/importRoutes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(
    cors({
      origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(",").map((s) => s.trim()),
      methods: ["GET", "POST", "OPTIONS"],
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/", (_req, res) => {
    res.json({
      success: true,
      message: "GrowEasy AI CSV Importer API",
      docs: {
        health: "GET /api/health",
        preview: "POST /api/preview (multipart field: file)",
        import: "POST /api/import (multipart field: file)",
      },
    });
  });

  app.use("/api", importRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
