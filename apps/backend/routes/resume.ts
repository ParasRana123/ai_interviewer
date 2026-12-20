import express from "express";
import { z } from "zod";
import { parseResume } from "../services/llm.service";
import { extractText } from "../services/pdf.service";
import { extractProfiles } from "../utils/urlExtractor";
import { getGithuStats } from "../services/github.service";
import { getLeetcodeStats } from "../services/leecode.service";
import { getCodeforcesStats } from "../services/codeforces.service";
import { prisma } from "../prisma/db";
import { calculateResult } from "../result";
import { startInterviewSession, generateNextInterviewTurn } from "../services/interview.service";
import { extractProfileFromResumeBuffer } from "../services/profile.service";
import { getInterviewHistoryByUserId } from "../services/history.service";
import {
  CreateInterviewFromProfileSchema,
  ProfileRoleSchema,
} from "../types/resume.schema";
import { uploadSingleResumePdf } from "../middleware/upload";
import { createRateLimiter } from "../middleware/rateLimit";
import {
  authenticateRequest,
  isAuthEnforcementEnabled,
  isAuthorizedForUser,
} from "../middleware/auth";

const router = express.Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const USER_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const MAX_CANDIDATE_MESSAGE_LENGTH = 8000;

const InterviewMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Message content cannot be empty")
    .max(MAX_CANDIDATE_MESSAGE_LENGTH, "Message exceeds maximum allowed length"),
});

const aiEndpointLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  keyPrefix: "ai-interview",
  message: "Too many AI interview requests. Please wait a minute and try again.",
});

function isValidInterviewId(id: unknown): id is string {
  return typeof id === "string" && UUID_REGEX.test(id);
}

function isValidUserId(id: unknown): id is string {
  return typeof id === "string" && USER_ID_PATTERN.test(id);
}

function sendRouteError(res: express.Response, err: any, fallbackMessage: string) {
  const message = typeof err?.message === "string" ? err.message : fallbackMessage;
  if (/forbidden/i.test(message)) {
    return res.status(403).json({ success: false, error: message, message });
  }
  if (/not found/i.test(message)) {
    return res.status(404).json({ success: false, error: message, message });
  }
  const safeMessage =
    process.env.NODE_ENV === "production" ? fallbackMessage : message || fallbackMessage;
  return res.status(500).json({
    success: false,
    error: safeMessage,
    message: safeMessage,
  });
}

async function assertInterviewAccess(interviewId: string, req: express.Request) {
  if (!req.auth?.userId) return;
  const row = await prisma.interview.findUnique({
    where: { id: interviewId },
    select: { userId: true },
  });
  if (row?.userId && row.userId !== req.auth.userId) {
    throw new Error("Forbidden: you do not have access to this interview session");
  }
}

router.post("/upload-resume", authenticateRequest, aiEndpointLimiter, uploadSingleResumePdf, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "No resume file uploaded. Please select a PDF file.",
        message: "No resume file uploaded. Please select a PDF file.",
      });
    }

    let resumeText = "";
    try {
      resumeText = await extractText(req.file.buffer);
    } catch (extractErr) {
      console.warn("Text extraction notice:", extractErr);
    }

    if (!resumeText || resumeText.trim().length < 5) {
      console.info(
        "PDF text extraction produced minimal text. Initializing standard candidate profile."
      );
      const originalName = req.file.originalname
        ? req.file.originalname.replace(/\.[^/.]+$/, "")
        : "Candidate";
      resumeText = `${originalName}\nSkills: Software Engineering, Problem Solving, Computer Science\nResume Document: Uploaded PDF`;
    }

    const parsedResume = await parseResume(resumeText);
    const profiles = extractProfiles(resumeText);
    const enrichedResume: any = {
      ...parsedResume,
      githubStats: null,
      leetcodeStats: null,
      codeforcesStats: null,
    };

    const profilePromises: Promise<any>[] = [];

    if (profiles.github) {
      profilePromises.push(
        getGithuStats(profiles.github)
          .then((stats) => {
            enrichedResume.githubStats = stats;
          })
          .catch((err) => console.warn("GitHub Stats Notice:", err?.message || err))
      );
    }
    if (profiles.leetcode) {
      profilePromises.push(
        getLeetcodeStats(profiles.leetcode)
          .then((stats) => {
            enrichedResume.leetcodeStats = stats;
          })
          .catch((err) => console.warn("LeetCode Stats Notice:", err?.message || err))
      );
    }
    if (profiles.codeforces) {
      profilePromises.push(
        getCodeforcesStats(profiles.codeforces)
          .then((stats) => {
            enrichedResume.codeforcesStats = stats;
          })
          .catch((err) => console.warn("Codeforces Stats Notice:", err?.message || err))
      );
    }

    if (profilePromises.length > 0) {
      await Promise.allSettled(profilePromises);
    }

    const rawRole = typeof req.body?.role === "string" ? req.body.role.trim() : "SDE";
    const parsedRole = ProfileRoleSchema.safeParse(rawRole);
    const interviewRole = parsedRole.success ? parsedRole.data : "SDE";

      const rawBodyUserId =
        typeof req.body?.userId === "string" ? req.body.userId.trim() : undefined;
      const effectiveUserId =
        req.auth?.userId ??
        (rawBodyUserId && isValidUserId(rawBodyUserId) && !isAuthEnforcementEnabled()
          ? rawBodyUserId
          : null);

      const interview = await prisma.interview.create({
        data: {
          userId: effectiveUserId,
        role: interviewRole,
        name: enrichedResume.name || "Candidate",
        email: enrichedResume.email || null,
        phone: enrichedResume.phone || null,
        education: enrichedResume.education || [],
        experience: enrichedResume.experience || [],
        projects: enrichedResume.projects || [],
        skills: enrichedResume.skills || [],
        achievements: enrichedResume.achievements || [],
        codingProfiles: {
          ...(enrichedResume.codingProfiles || {}),
          githubStats: enrichedResume.githubStats,
          leetcodeStats: enrichedResume.leetcodeStats,
          codeforcesStats: enrichedResume.codeforcesStats,
        },
        status: "PRE",
        score: 0,
      },
    });

    return res.status(200).json({
      success: true,
      interviewId: interview.id,
      role: interview.role,
      data: enrichedResume,
    });
  } catch (error: any) {
    console.error("Resume Processing Error:", error);
    return sendRouteError(res, error, "Failed to process resume");
  }
});

router.post(
  "/interview/parse-preview",
  authenticateRequest,
  aiEndpointLimiter,
  uploadSingleResumePdf,
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: "No resume file uploaded. Please select a PDF file.",
        });
      }

      const rawRole = typeof req.body?.role === "string" ? req.body.role.trim() : "SDE";
      const parsedRole = ProfileRoleSchema.safeParse(rawRole);
      if (!parsedRole.success) {
        return res.status(400).json({
          success: false,
          error: "Invalid interview role. Expected SDE, ML, or DATA_ENGINEER.",
        });
      }

      const extracted = await extractProfileFromResumeBuffer(
        req.file.buffer,
        req.file.originalname || "resume.pdf",
        undefined,
        parsedRole.data
      );

      return res.status(200).json({
        success: true,
        role: parsedRole.data,
        data: extracted,
      });
    } catch (error: any) {
      console.error("Interview Preview Parse Error:", error);
      return sendRouteError(res, error, "Failed to parse resume preview");
    }
  }
);

router.post(
  "/interview/create-from-profile",
  authenticateRequest,
  aiEndpointLimiter,
  async (req, res) => {
    try {
      const parsed = CreateInterviewFromProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid interview profile payload",
          details: parsed.error.flatten(),
        });
      }

      const payload = parsed.data;
      const profileLinksText = [
        payload.githubUrl,
        payload.linkedinUrl,
        payload.portfolioUrl,
        payload.professionalSummary,
      ]
        .filter(Boolean)
        .join("\n");

      const extractedLinks = extractProfiles(profileLinksText);
      const codingStats: Record<string, any> = {
        github: payload.githubUrl || null,
        linkedin: payload.linkedinUrl || null,
        portfolio: payload.portfolioUrl || null,
        githubStats: null,
        leetcodeStats: null,
        codeforcesStats: null,
      };

      const enrichmentTasks: Promise<void>[] = [];
      if (extractedLinks.github) {
        enrichmentTasks.push(
          getGithuStats(extractedLinks.github)
            .then((stats) => {
              codingStats.githubStats = stats;
            })
            .catch(() => {})
        );
      }
      if (extractedLinks.leetcode) {
        enrichmentTasks.push(
          getLeetcodeStats(extractedLinks.leetcode)
            .then((stats) => {
              codingStats.leetcodeStats = stats;
            })
            .catch(() => {})
        );
      }
      if (extractedLinks.codeforces) {
        enrichmentTasks.push(
          getCodeforcesStats(extractedLinks.codeforces)
            .then((stats) => {
              codingStats.codeforcesStats = stats;
            })
            .catch(() => {})
        );
      }

      if (enrichmentTasks.length > 0) {
        await Promise.allSettled(enrichmentTasks);
      }

      const fallbackUserId =
        payload.userId && isValidUserId(payload.userId) && !isAuthEnforcementEnabled()
          ? payload.userId
          : null;

      const interview = await prisma.interview.create({
        data: {
          userId: req.auth?.userId ?? fallbackUserId,
          role: payload.role,
          targetRole: payload.targetRole.trim() || null,
          durationMinutes: payload.durationMinutes,
          interviewerStyle: payload.interviewerStyle,
          name: payload.fullName.trim(),
          email: payload.email.trim() || null,
          phone: payload.phone.trim() || null,
          education: payload.education,
          experience: payload.experience,
          projects: payload.projects,
          skills: payload.skills,
          achievements: payload.achievements,
          codingProfiles: codingStats,
          status: "PRE",
          score: 0,
        },
      });

      return res.status(200).json({
        success: true,
        interviewId: interview.id,
        role: interview.role,
        targetRole: interview.targetRole,
        durationMinutes: interview.durationMinutes,
        interviewerStyle: interview.interviewerStyle,
      });
    } catch (error: any) {
      console.error("Create Interview From Profile Error:", error);
      return sendRouteError(res, error, "Failed to create interview session");
    }
  }
);

router.post("/session/:interviewId", authenticateRequest, async (req, res) => {
  if (!isValidInterviewId(req.params.interviewId)) {
    return res.status(400).json({ success: false, error: "Invalid interviewId format" });
  }
  return res.status(200).json({
    success: true,
    mode: "gemini-speech",
    message: "Gemini Live Conversational Voice engine is active.",
  });
});

router.post("/interview/start/:interviewId", authenticateRequest, aiEndpointLimiter, async (req, res) => {
  try {
    const { interviewId } = req.params;
    if (!isValidInterviewId(interviewId)) {
      return res.status(400).json({ success: false, error: "Invalid interviewId format" });
    }
    await assertInterviewAccess(interviewId, req);
    const result = await startInterviewSession(interviewId);
    return res.status(200).json(result);
  } catch (error: any) {
    console.error("Error starting interview session:", error);
    return sendRouteError(res, error, "Failed to start interview session");
  }
});

router.post("/interview/respond/:interviewId", authenticateRequest, aiEndpointLimiter, async (req, res) => {
  try {
    const { interviewId } = req.params;
    if (!isValidInterviewId(interviewId)) {
      return res.status(400).json({ success: false, error: "Invalid interviewId format" });
    }

    const parsedBody = InterviewMessageSchema.safeParse(req.body);
    if (!parsedBody.success) {
      return res.status(400).json({
        success: false,
        error: parsedBody.error.issues[0]?.message || "Message content cannot be empty",
      });
    }

    await assertInterviewAccess(interviewId, req);
    const result = await generateNextInterviewTurn(interviewId, parsedBody.data.message);
    return res.status(200).json(result);
  } catch (error: any) {
    console.error("Error generating interview response:", error);
    return sendRouteError(res, error, "Failed to generate interview response");
  }
});

router.get("/interview/details/:interviewId", authenticateRequest, async (req, res) => {
  try {
    const { interviewId } = req.params;
    if (!isValidInterviewId(interviewId)) {
      return res.status(400).json({ success: false, error: "Invalid interviewId format" });
    }

    const interview = await prisma.interview.findUnique({
      where: { id: interviewId },
      include: {
        conversations: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!interview) {
      return res.status(404).json({ success: false, error: "Interview not found" });
    }

    if (interview.userId && req.auth?.userId && interview.userId !== req.auth.userId) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: you do not have access to this interview session",
      });
    }

    return res.status(200).json({
      success: true,
      interview: {
        id: interview.id,
        role: interview.role,
        targetRole: interview.targetRole,
        durationMinutes: interview.durationMinutes,
        interviewerStyle: interview.interviewerStyle,
        name: interview.name,
        email: interview.email,
        education: interview.education,
        experience: interview.experience,
        projects: interview.projects,
        skills: interview.skills,
        codingProfiles: interview.codingProfiles,
        status: interview.status,
        conversations: interview.conversations.map((c) => ({
          id: c.id,
          type: c.type,
          message: c.message,
          createdAt: c.createdAt,
        })),
      },
    });
  } catch (error: any) {
    console.error("Error fetching interview details:", error);
    return sendRouteError(res, error, "Failed to fetch interview details");
  }
});

router.post("/session1/:interviewId", authenticateRequest, aiEndpointLimiter, async (req, res) => {
  try {
    const { interviewId } = req.params;
    if (!isValidInterviewId(interviewId)) {
      return res.status(400).json({ success: false, error: "Invalid interviewId format" });
    }

    const parsedBody = InterviewMessageSchema.safeParse(req.body);
    if (!parsedBody.success) {
      return res.status(400).json({
        success: false,
        error: parsedBody.error.issues[0]?.message || "Message content cannot be empty",
      });
    }

    await assertInterviewAccess(interviewId, req);
    const result = await generateNextInterviewTurn(interviewId, parsedBody.data.message);
    return res.status(200).json({
      success: true,
      message: "User transcript processed",
      reply: result.reply,
      id: result.id,
    });
  } catch (error: any) {
    console.error("Error in session1 turn:", error);
    return sendRouteError(res, error, "Failed to process interview response");
  }
});

router.get("/interview/history/:userId", authenticateRequest, async (req, res) => {
  try {
    const userId = typeof req.params.userId === "string" ? req.params.userId.trim() : undefined;
    if (!isValidUserId(userId)) {
      return res.status(400).json({ success: false, error: "Invalid or missing userId parameter" });
    }

    if (!isAuthorizedForUser(req, userId)) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: you can only access your own interview history",
      });
    }

    const interviews = await getInterviewHistoryByUserId(userId);
    return res.status(200).json({
      success: true,
      interviews,
    });
  } catch (error: any) {
    console.error("Error fetching interview history:", error);
    return sendRouteError(res, error, "Failed to fetch interview history");
  }
});

router.get("/result/:interviewId", authenticateRequest, aiEndpointLimiter, async (req, res) => {
  try {
    const { interviewId } = req.params;
    if (!isValidInterviewId(interviewId)) {
      return res.status(400).json({ success: false, message: "Invalid interviewId format" });
    }

    const interview = await prisma.interview.findFirst({
      where: {
        id: interviewId,
      },
      include: {
        conversations: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: "Interview not found",
      });
    }

    if (interview.userId && req.auth?.userId && interview.userId !== req.auth.userId) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: you do not have access to this interview report",
      });
    }

    let feedbackText = interview.feedback || "";
    let strengths: string[] = [];
    let improvements: string[] = [];
    let score = interview.score || 0;

    if (interview.feedback) {
      try {
        const parsed = JSON.parse(interview.feedback);
        if (parsed && typeof parsed === "object") {
          feedbackText = parsed.feedback || feedbackText;
          strengths = Array.isArray(parsed.strengths) ? parsed.strengths : [];
          improvements = Array.isArray(parsed.improvements) ? parsed.improvements : [];
        }
      } catch {
        // Plain text feedback legacy format
      }
    }

    if (interview.status !== "DONE" || !interview.feedback || score === 0) {
      const evaluation = await calculateResult(
        interview.conversations.map((c) => ({
          type: c.type as "ASSISTANT" | "USER",
          message: c.message,
          createdAt: c.createdAt,
        }))
      );

      feedbackText = evaluation.feedback;
      score = evaluation.score;
      strengths = evaluation.strengths || [];
      improvements = evaluation.improvements || [];

      const serializedFeedback = JSON.stringify({
        feedback: evaluation.feedback,
        strengths: evaluation.strengths,
        improvements: evaluation.improvements,
      });

      await prisma.interview.update({
        where: {
          id: interviewId,
        },
        data: {
          status: "DONE",
          feedback: serializedFeedback,
          score: evaluation.score,
        },
      });
    }

    return res.json({
      score,
      feedback: feedbackText,
      strengths,
      improvements,
      status: "DONE",
      role: interview.role,
      targetRole: interview.targetRole,
      interviewerStyle: interview.interviewerStyle,
      durationMinutes: interview.durationMinutes,
      createdAt: interview.createdAt,
      candidateName: interview.name,
      transcript: interview.conversations.map((c) => ({
        type: c.type,
        content: c.message,
        createdAt: c.createdAt,
      })),
    });
  } catch (err: any) {
    console.error("Error generating interview result:", err);
    return res.status(500).json({ success: false, message: "Failed to generate interview report" });
  }
});

export default router;
