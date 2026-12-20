import { prisma } from "../prisma/db";
import type { ProfileRole, InterviewerStyle } from "../types/resume.schema";

export interface InterviewHistoryEntry {
  id: string;
  role: ProfileRole;
  targetRole: string;
  durationMinutes: number;
  interviewerStyle: InterviewerStyle;
  candidateName: string;
  status: "PRE" | "INPROGRESS" | "DONE";
  score: number;
  feedbackSummary: string;
  messageCount: number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export function extractFeedbackSummary(rawFeedback: string | null | undefined): string {
  if (!rawFeedback || !rawFeedback.trim()) return "";
  const trimmed = rawFeedback.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object" && typeof parsed.feedback === "string") {
        return parsed.feedback.trim();
      }
    } catch {
      // Fallback to raw text
    }
  }
  return trimmed;
}

function normalizeRole(role: unknown): ProfileRole {
  if (role === "ML" || role === "DATA_ENGINEER") return role;
  return "SDE";
}

function normalizeStyle(style: unknown): InterviewerStyle {
  if (style === "FRIENDLY" || style === "TOUGH") return style;
  return "REALISTIC";
}

export function formatDefaultRoleLabel(role: ProfileRole): string {
  if (role === "ML") return "Machine Learning Engineer";
  if (role === "DATA_ENGINEER") return "Data Engineer";
  return "Software Development Engineer (SDE)";
}

export function formatInterviewHistoryRow(row: any): InterviewHistoryEntry {
  const role = normalizeRole(row.role);
  return {
    id: row.id,
    role,
    targetRole: row.targetRole?.trim() || formatDefaultRoleLabel(role),
    durationMinutes: typeof row.durationMinutes === "number" ? row.durationMinutes : 30,
    interviewerStyle: normalizeStyle(row.interviewerStyle),
    candidateName: row.name?.trim() || "Candidate",
    status: row.status === "DONE" || row.status === "INPROGRESS" ? row.status : "PRE",
    score: typeof row.score === "number" ? row.score : 0,
    feedbackSummary: extractFeedbackSummary(row.feedback),
    messageCount: typeof row._count?.conversations === "number" ? row._count.conversations : 0,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function getInterviewHistoryByUserId(
  userId: string
): Promise<InterviewHistoryEntry[]> {
  const rows = await prisma.interview.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      role: true,
      targetRole: true,
      durationMinutes: true,
      interviewerStyle: true,
      name: true,
      status: true,
      score: true,
      feedback: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: { conversations: true },
      },
    },
  });

  return rows.map(formatInterviewHistoryRow);
}
