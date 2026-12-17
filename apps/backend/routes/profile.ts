import express from "express";
import { ProfilePayloadSchema, ProfileRoleSchema } from "../types/resume.schema";
import {
  deleteProfileByUserIdAndRole,
  extractProfileFromResumeBuffer,
  getProfilesByUserId,
  upsertProfile,
} from "../services/profile.service";
import { uploadSingleResumePdf } from "../middleware/upload";
import { createRateLimiter } from "../middleware/rateLimit";
import { authenticateRequest, isAuthorizedForUser } from "../middleware/auth";

const router = express.Router();

const USER_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

const profileUploadLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 25,
  keyPrefix: "profile-upload",
  message: "Too many resume upload requests. Please wait a minute and try again.",
});

function isValidUserId(userId: string | undefined): userId is string {
  return Boolean(userId && USER_ID_PATTERN.test(userId));
}

router.use("/profile", authenticateRequest);

router.get("/profile/:userId", async (req, res) => {
  try {
    const userId = req.params.userId?.trim();
    if (!isValidUserId(userId)) {
      return res.status(400).json({ success: false, error: "Invalid or missing userId parameter" });
    }

    if (!isAuthorizedForUser(req, userId)) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: you can only access your own profile",
      });
    }

    const profiles = await getProfilesByUserId(userId);
    const requestedRoleParam = typeof req.query?.role === "string" ? req.query.role.trim() : "";
    const parsedRole = requestedRoleParam ? ProfileRoleSchema.safeParse(requestedRoleParam) : null;
    const activeProfile = parsedRole?.success
      ? profiles[parsedRole.data]
      : profiles.SDE ?? profiles.ML ?? profiles.DATA_ENGINEER ?? null;

    return res.status(200).json({
      success: true,
      profile: activeProfile,
      profiles,
    });
  } catch (error: any) {
    console.error("Error fetching profile:", error);
    return res.status(500).json({
      success: false,
      error: "Failed to fetch profile",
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

    const targetUserId = parsed.data.userId.trim();
    if (!isValidUserId(targetUserId)) {
      return res.status(400).json({ success: false, error: "Invalid userId format" });
    }

    if (!isAuthorizedForUser(req, targetUserId)) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: you can only modify your own profile",
      });
    }

    const profile = await upsertProfile({
      ...parsed.data,
      userId: req.auth?.userId || targetUserId,
    });
    return res.status(200).json({
      success: true,
      profile,
    });
  } catch (error: any) {
    console.error("Error saving profile:", error);
    return res.status(500).json({
      success: false,
      error: "Failed to save profile",
    });
  }
});

router.delete("/profile/:userId/:role", async (req, res) => {
  try {
    const userId = req.params.userId?.trim();
    const role = req.params.role?.trim();
    if (!isValidUserId(userId)) {
      return res.status(400).json({ success: false, error: "Invalid or missing userId parameter" });
    }

    if (!isAuthorizedForUser(req, userId)) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: you can only delete your own profile",
      });
    }

    const parsedRole = ProfileRoleSchema.safeParse(role);
    if (!parsedRole.success) {
      return res.status(400).json({ success: false, error: "Invalid profile role" });
    }

    const deleted = await deleteProfileByUserIdAndRole(userId, parsedRole.data);
    return res.status(200).json({
      success: true,
      deleted,
    });
  } catch (error: any) {
    console.error("Error deleting role profile:", error);
    return res.status(500).json({
      success: false,
      error: "Failed to delete role profile",
    });
  }
});

router.post(
  "/profile/upload-resume",
  profileUploadLimiter,
  uploadSingleResumePdf,
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: "No resume file uploaded. Please select a PDF file.",
        });
      }

      const rawUserId = typeof req.body?.userId === "string" ? req.body.userId.trim() : undefined;
      if (rawUserId && !isValidUserId(rawUserId)) {
        return res.status(400).json({ success: false, error: "Invalid userId format" });
      }

      if (rawUserId && !isAuthorizedForUser(req, rawUserId)) {
        return res.status(403).json({
          success: false,
          error: "Forbidden: userId mismatch",
        });
      }

      const rawRole = typeof req.body?.role === "string" ? req.body.role.trim() : "SDE";
      const parsedRole = ProfileRoleSchema.safeParse(rawRole);
      if (!parsedRole.success) {
        return res.status(400).json({
          success: false,
          error: "Invalid profile role. Expected SDE, ML, or DATA_ENGINEER.",
        });
      }

      const effectiveUserId = req.auth?.userId || rawUserId || undefined;
      const extracted = await extractProfileFromResumeBuffer(
        req.file.buffer,
        req.file.originalname || "resume.pdf",
        effectiveUserId,
        parsedRole.data
      );

      return res.status(200).json({
        success: true,
        role: parsedRole.data,
        data: extracted,
      });
    } catch (error: any) {
      console.error("Error extracting profile from resume:", error);
      return res.status(500).json({
        success: false,
        error: "Failed to extract profile from resume",
      });
    }
  }
);

export default router;
