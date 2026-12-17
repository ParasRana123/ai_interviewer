import type { NextFunction, Request, Response } from "express";
import multer from "multer";

export const MAX_RESUME_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RESUME_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const isPdfMime = file.mimetype === "application/pdf";
    const isPdfExtension = file.originalname?.toLowerCase().endsWith(".pdf");
    if (isPdfMime || isPdfExtension) {
      cb(null, true);
    } else {
      cb(new Error("INVALID_FILE_TYPE"));
    }
  },
});

export function uploadSingleResumePdf(req: Request, res: Response, next: NextFunction) {
  pdfUpload.single("resume")(req, res, (err: any) => {
    if (!err) return next();

    if (err?.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        success: false,
        error: "Resume file exceeds the 10MB size limit.",
        message: "Resume file exceeds the 10MB size limit.",
      });
    }

    if (err?.message === "INVALID_FILE_TYPE") {
      return res.status(400).json({
        success: false,
        error: "Invalid file type. Please upload a PDF file.",
        message: "Invalid file type. Please upload a PDF file.",
      });
    }

    return res.status(400).json({
      success: false,
      error: err?.message || "Failed to process uploaded file.",
      message: err?.message || "Failed to process uploaded file.",
    });
  });
}
