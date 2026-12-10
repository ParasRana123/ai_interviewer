import express from "express";
import multer from "multer";
import { ProfilePayloadSchema } from "../types/resume.schema";
import {
  extractProfileFromResumeBuffer,
  getProfileByUserId,
  upsertProfile,
} from "../services/profile.service";

const router = express.Router();
const upload = multer({
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

router.get("/profile/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    if (!userId || !userId.trim()) {
      return res.status(400).json({ success: false, error: "Missing userId parameter" });
    }

    const profile = await getProfileByUserId(userId.trim());
    return res.status(200).json({
      success: true,
      profile,
    });
  } catch (error: any) {
    console.error("Error fetching profile:", error);
    return res.status(500).json({
      success: false,
      error: error?.message || "Failed to fetch profile",
    });
  }
});

router.put("/profile", async (req, res) => {
  try {
    const parsed = ProfilePayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "Invalid profile payload",
        details: parsed.error.flatten(),
      });
    }

    const profile = await upsertProfile(parsed.data);
    return res.status(200).json({
      success: true,
      profile,
    });
  } catch (error: any) {
    console.error("Error saving profile:", error);
    return res.status(500).json({
      success: false,
      error: error?.message || "Failed to save profile",
    });
  }
});

router.post("/profile/upload-resume", upload.single("resume"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "No resume file uploaded. Please select a PDF file.",
      });
    }

    const userId = typeof req.body?.userId === "string" ? req.body.userId.trim() : undefined;
    const extracted = await extractProfileFromResumeBuffer(
      req.file.buffer,
      req.file.originalname || "resume.pdf",
      userId || undefined
    );

    return res.status(200).json({
      success: true,
      data: extracted,
    });
  } catch (error: any) {
    console.error("Error extracting profile from resume:", error);
    return res.status(500).json({
      success: false,
      error: error?.message || "Failed to extract profile from resume",
    });
  }
});

export default router;
