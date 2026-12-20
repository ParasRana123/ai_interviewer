import { requestWithApiFallback } from "./api";
import type { ProfileRole, UserProfile } from "@/types/profile";

export type InterviewDuration = 15 | 30 | 45;
export type InterviewerStyle = "FRIENDLY" | "REALISTIC" | "TOUGH";

export interface InterviewLaunchSettings {
  targetRole: string;
  durationMinutes: InterviewDuration;
  interviewerStyle: InterviewerStyle;
}

export interface InterviewHistoryItem {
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
  createdAt: string;
  updatedAt: string;
}

export async function fetchInterviewHistory(userId: string): Promise<InterviewHistoryItem[]> {
  if (!userId.trim()) return [];
  const res = await requestWithApiFallback<{
    success: boolean;
    interviews: InterviewHistoryItem[];
  }>("get", `/interview/history/${encodeURIComponent(userId.trim())}`, undefined, {
    timeout: 20000,
  });

  if (!res?.success || !Array.isArray(res.interviews)) {
    throw new Error("Unexpected response while loading interview history.");
  }

  return res.interviews;
}

const DRAFT_STORAGE_PREFIX = "AI_INTERVIEWER_DRAFT_";

export function saveInterviewDraftToSession(role: ProfileRole, profile: UserProfile): void {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(`${DRAFT_STORAGE_PREFIX}${role}`, JSON.stringify(profile));
  } catch {
    // Ignore sessionStorage errors
  }
}

export function readInterviewDraftFromSession(role: ProfileRole): UserProfile | null {
  if (typeof window === "undefined" || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(`${DRAFT_STORAGE_PREFIX}${role}`);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export function clearInterviewDraftFromSession(role: ProfileRole): void {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    window.sessionStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${role}`);
  } catch {
    // Ignore sessionStorage errors
  }
}

export async function parseResumeForInterviewPreview(
  file: File,
  role: ProfileRole
): Promise<Partial<UserProfile>> {
  const formData = new FormData();
  formData.append("resume", file);
  formData.append("role", role);

  const res = await requestWithApiFallback<{
    success: boolean;
    role?: ProfileRole;
    data: Partial<UserProfile>;
  }>("post", "/interview/parse-preview", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 60000,
  });

  if (!res?.success || !res?.data) {
    throw new Error("Unexpected response from resume preview parser.");
  }

  return {
    ...res.data,
    role: res.data.role ?? role,
    resumeFileName: res.data.resumeFileName ?? file.name,
  };
}

export async function createInterviewFromProfile(
  profile: UserProfile,
  settings?: Partial<InterviewLaunchSettings>
): Promise<{
  interviewId: string;
  role: ProfileRole;
  targetRole?: string;
  durationMinutes?: InterviewDuration;
  interviewerStyle?: InterviewerStyle;
}> {
  const res = await requestWithApiFallback<{
    success: boolean;
    interviewId: string;
    role?: ProfileRole;
    targetRole?: string;
    durationMinutes?: InterviewDuration;
    interviewerStyle?: InterviewerStyle;
  }>(
    "post",
    "/interview/create-from-profile",
    {
      userId: profile.userId?.trim() || undefined,
      role: profile.role,
      targetRole: settings?.targetRole ?? "",
      durationMinutes: settings?.durationMinutes ?? 30,
      interviewerStyle: settings?.interviewerStyle ?? "REALISTIC",
      fullName: profile.fullName.trim() || "Candidate",
      email: profile.email,
      phone: profile.phone,
      linkedinUrl: profile.linkedinUrl,
      githubUrl: profile.githubUrl,
      portfolioUrl: profile.portfolioUrl,
      professionalSummary: profile.professionalSummary,
      education: profile.education,
      experience: profile.experience,
      projects: profile.projects,
      skills: profile.skills,
      achievements: profile.achievements,
    },
    { timeout: 30000 }
  );

  if (!res?.success || !res?.interviewId) {
    throw new Error("Failed to create interview session from profile.");
  }

  return {
    interviewId: res.interviewId,
    role: res.role ?? profile.role,
    targetRole: res.targetRole,
    durationMinutes: res.durationMinutes,
    interviewerStyle: res.interviewerStyle,
  };
}
