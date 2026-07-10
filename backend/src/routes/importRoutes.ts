import { Router } from "express";
import { hasOpenAIKey, env } from "../config/env.js";
import { HttpError } from "../middleware/errorHandler.js";
import { upload } from "../middleware/upload.js";
import { ImportService } from "../services/importService.js";
import { parseCsvBuffer } from "../services/csvParser.js";

const router = Router();
const importService = new ImportService();

router.get("/health", (_req, res) => {
  res.json({
    success: true,
    service: "groweasy-csv-importer-api",
    timestamp: new Date().toISOString(),
    ai: {
      provider: hasOpenAIKey ? "openai-compatible" : "heuristic-fallback",
      model: hasOpenAIKey ? env.OPENAI_MODEL : null,
      baseUrl: hasOpenAIKey ? env.OPENAI_BASE_URL : null,
      mode: hasOpenAIKey ? env.OPENAI_API_MODE : null,
      batchSize: env.AI_BATCH_SIZE,
    },
  });
});

/**
 * Preview endpoint: parse CSV only, no AI.
 * Optional helper for clients that prefer server-side parse.
 */
router.post("/preview", upload.single("file"), (req, res, next) => {
  try {
    if (!req.file) {
      throw new HttpError(400, "CSV file is required (field name: file)");
    }

    const parsed = parseCsvBuffer(req.file.buffer);
    const previewRows = parsed.rows.slice(0, 100).map((r) => ({
      rowIndex: r.rowIndex,
      ...r.data,
    }));

    res.json({
      success: true,
      headers: parsed.headers,
      totalRows: parsed.totalRows,
      previewRows,
      fileName: req.file.originalname,
      fileSize: req.file.size,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Main import endpoint: CSV -> AI extraction -> GrowEasy CRM JSON
 */
router.post("/import", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new HttpError(400, "CSV file is required (field name: file)");
    }

    const result = await importService.importCsv(req.file.buffer);
    res.json({
      ...result,
      fileName: req.file.originalname,
      fileSize: req.file.size,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
