import express from "express";
import { authenticateRequest, isAuthorizedForUser } from "../middleware/auth";
import { createRateLimiter } from "../middleware/rateLimit";
import { uploadSingleResumePdf } from "../middleware/upload";
import { extractText } from "../services/pdf.service";
import { getProfilesByUserId } from "../services/profile.service";
import { roastResumeText, serializeProfileForRoast } from "../services/roast.service";
import {
  RoastPersonaSchema,
  RoastProfileRequestSchema,
  RoastTextRequestSchema,
} from "../types/roast.schema";

const router = express.Router();

const USER_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

const roastLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 20,
  keyPrefix: "resume-roast",
  message: "Too many roast requests. Give your ego a minute to cool down and try again.",
});

router.use("/roast", authenticateRequest);

router.post("/roast/upload", roastLimiter, uploadSingleResumePdf, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "No resume file uploaded. Please select a PDF file.",
      });
    }

    const personaParsed = RoastPersonaSchema.safeParse(req.body?.persona);
    const persona = personaParsed.success ? personaParsed.data : "SCORCHED_EARTH";

    let resumeText = "";
    try {
      resumeText = await extractText(req.file.buffer);
    } catch (extractErr) {
      console.warn("Roast PDF extraction notice:", extractErr);
    }

    if (!resumeText || resumeText.trim().length < 20) {
      return res.status(400).json({
        success: false,
        error:
          "Could not extract readable text from this PDF. Upload a text-based PDF or paste your resume text directly.",
      });
    }

    const sourceLabel = req.file.originalname?.trim() || "Uploaded Resume.pdf";
    const roast = await roastResumeText({
      text: resumeText,
      sourceLabel,
      persona,
    });

    return res.status(200).json({
      success: true,
      roast,
    });
  } catch (err: any) {
    console.error("Error roasting uploaded resume:", err);
    return res.status(500).json({
      success: false,
      error: "Failed to roast resume",
    });
  }
});

router.post("/roast/profile", roastLimiter, async (req, res) => {
  try {
    const parsed = RoastProfileRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "Invalid roast profile request",
        details: parsed.error.flatten(),
      });
    }

    const { userId, role, persona } = parsed.data;
    if (!USER_ID_PATTERN.test(userId)) {
      return res.status(400).json({
        success: false,
        error: "Invalid userId format",
      });
    }

    if (!isAuthorizedForUser(req, userId)) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: you can only roast your own saved profile",
      });
    }

    const profiles = await getProfilesByUserId(userId);
    const targetProfile = profiles[role];
    if (!targetProfile) {
      return res.status(404).json({
        success: false,
        error: `No saved ${role} profile resume found. Upload it on the Profile page or upload a PDF directly.`,
      });
    }

    const serialized = serializeProfileForRoast(targetProfile);
    if (serialized.length < 20) {
      return res.status(400).json({
        success: false,
        error: "Your saved profile doesn't have enough resume details yet to roast.",
      });
    }

    const sourceLabel = targetProfile.resumeFileName || `${role} Saved Profile`;
    const roast = await roastResumeText({
      text: serialized,
      sourceLabel,
      persona,
    });

    return res.status(200).json({
      success: true,
      roast,
    });
  } catch (err: any) {
    console.error("Error roasting saved profile:", err);
    return res.status(500).json({
      success: false,
      error: "Failed to roast saved profile",
    });
  }
});

router.post("/roast/text", roastLimiter, async (req, res) => {
  try {
    const parsed = RoastTextRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid resume text payload",
        details: parsed.error.flatten(),
      });
    }

    const roast = await roastResumeText({
      text: parsed.data.resumeText,
      sourceLabel: parsed.data.label || "Pasted Resume",
      persona: parsed.data.persona,
    });

    return res.status(200).json({
      success: true,
      roast,
    });
  } catch (err: any) {
    console.error("Error roasting resume text:", err);
    return res.status(500).json({
      success: false,
      error: "Failed to roast resume text",
    });
  }
});

export default router;
