import multer from "multer";
import path from "path";
import { HttpError } from "./errorHandler.js";

const storage = multer.memoryStorage();

function fileFilter(
  _req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) {
  const ext = path.extname(file.originalname || "").toLowerCase();
  const allowedMime = new Set([
    "text/csv",
    "application/csv",
    "application/vnd.ms-excel",
    "text/plain",
    "application/octet-stream",
  ]);

  // Extension is authoritative; MIME types are unreliable across browsers/OS.
  if (ext !== ".csv") {
    return cb(new HttpError(400, "Only .csv files are allowed"));
  }

  if (file.mimetype && !allowedMime.has(file.mimetype) && file.mimetype !== "") {
    // Still allow common mislabeled CSV mimetypes if extension is .csv
    // but reject clearly non-text binary mimes.
    if (file.mimetype.startsWith("image/") || file.mimetype.startsWith("audio/") || file.mimetype.startsWith("video/")) {
      return cb(new HttpError(400, "Only CSV files are allowed"));
    }
  }

  cb(null, true);
}

export const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
    files: 1,
  },
  fileFilter,
});