import { prisma } from "../prisma/db";
import { extractText } from "./pdf.service";
import { parseResume } from "./llm.service";
import { PROFILE_ROLES, type ProfilePayload, type ProfileRole } from "../types/resume.schema";

export interface ProfileEducation {
  school: string;
  degree: string;
  major: string;
  startYear: string;
  endYear: string;
  gpa: string;
}

export interface ProfileExperience {
  company: string;
  role: string;
  startYear: string;
  endYear: string;
  city: string;
  country: string;
  description: string;
}

export interface ProfileProject {
  name: string;
  startYear: string;
  endYear: string;
  description: string;
  techStack: string[];
}

export interface ProfileRecord {
  id?: string;
  userId: string;
  role: ProfileRole;
  fullName: string;
  email: string;
  phone: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  professionalSummary: string;
  resumeFileName: string | null;
  education: ProfileEducation[];
  experience: ProfileExperience[];
  projects: ProfileProject[];
  skills: string[];
  achievements: string[];
  updatedAt?: Date | string;
}

export type ProfileMap = Record<ProfileRole, ProfileRecord | null>;

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item ?? "").trim()).filter(Boolean);
}

function asEducationArray(value: unknown): ProfileEducation[] {
  if (!Array.isArray(value)) return [];
  return value.map((item: any) => ({
    school: String(item?.school ?? item?.institution ?? "").trim(),
    degree: String(item?.degree ?? "").trim(),
    major: String(item?.major ?? "").trim(),
    startYear: String(item?.startYear ?? "").trim(),
    endYear: String(item?.endYear ?? "").trim(),
    gpa: String(item?.gpa ?? item?.cgpa ?? "").trim(),
  }));
}

function asExperienceArray(value: unknown): ProfileExperience[] {
  if (!Array.isArray(value)) return [];
  return value.map((item: any) => ({
    company: String(item?.company ?? "").trim(),
    role: String(item?.role ?? "").trim(),
    startYear: String(item?.startYear ?? "").trim(),
    endYear: String(item?.endYear ?? "").trim(),
    city: String(item?.city ?? "").trim(),
    country: String(item?.country ?? "").trim(),
    description: Array.isArray(item?.description)
      ? item.description.map((s: any) => String(s ?? "").trim()).filter(Boolean).join("\n")
      : String(item?.description ?? "").trim(),
  }));
}

function asProjectArray(value: unknown): ProfileProject[] {
  if (!Array.isArray(value)) return [];
  return value.map((item: any) => ({
    name: String(item?.name ?? item?.title ?? "").trim(),
    startYear: String(item?.startYear ?? "").trim(),
    endYear: String(item?.endYear ?? "").trim(),
    description: String(item?.description ?? "").trim(),
    techStack: asStringArray(item?.techStack),
  }));
}

function normalizeRole(role: unknown): ProfileRole {
  if (role === "ML" || role === "DATA_ENGINEER" || role === "SDE") {
    return role;
  }
  return "SDE";
}

export function formatProfileRecord(row: any): ProfileRecord {
  return {
    id: row.id,
    userId: row.userId,
    role: normalizeRole(row.role),
    fullName: row.fullName ?? "",
    email: row.email ?? "",
    phone: row.phone ?? "",
    linkedinUrl: row.linkedinUrl ?? "",
    githubUrl: row.githubUrl ?? "",
    portfolioUrl: row.portfolioUrl ?? "",
    professionalSummary: row.professionalSummary ?? "",
    resumeFileName: row.resumeFileName ?? null,
    education: asEducationArray(row.education),
    experience: asExperienceArray(row.experience),
    projects: asProjectArray(row.projects),
    skills: asStringArray(row.skills),
    achievements: asStringArray(row.achievements),
    updatedAt: row.updatedAt,
  };
}

export async function getProfilesByUserId(userId: string): Promise<ProfileMap> {
  const rows = await prisma.profile.findMany({ where: { userId } });
  const map: ProfileMap = {
    SDE: null,
    ML: null,
    DATA_ENGINEER: null,
  };
  for (const row of rows) {
    const formatted = formatProfileRecord(row);
    if (PROFILE_ROLES.includes(formatted.role)) {
      map[formatted.role] = formatted;
    }
  }
  return map;
}

export async function getProfileByUserId(
  userId: string,
  role: ProfileRole = "SDE"
): Promise<ProfileRecord | null> {
  const row = await prisma.profile.findUnique({
    where: { userId_role: { userId, role } },
  });
  return row ? formatProfileRecord(row) : null;
}

export async function deleteProfileByUserIdAndRole(
  userId: string,
  role: ProfileRole
): Promise<boolean> {
  const result = await prisma.profile.deleteMany({
    where: { userId, role },
  });
  return result.count > 0;
}

export async function upsertProfile(payload: ProfilePayload): Promise<ProfileRecord> {
  const role = normalizeRole(payload.role);
  const row = await prisma.profile.upsert({
    where: { userId_role: { userId: payload.userId, role } },
    create: {
      userId: payload.userId,
      role,
      fullName: payload.fullName.trim() || null,
      email: payload.email.trim() || null,
      phone: payload.phone.trim() || null,
      linkedinUrl: payload.linkedinUrl.trim() || null,
      githubUrl: payload.githubUrl.trim() || null,
      portfolioUrl: payload.portfolioUrl.trim() || null,
      professionalSummary: payload.professionalSummary.trim() || null,
      resumeFileName: payload.resumeFileName ?? null,
      education: payload.education,
      experience: payload.experience,
      projects: payload.projects,
      skills: payload.skills,
      achievements: payload.achievements,
    },
    update: {
      fullName: payload.fullName.trim() || null,
      email: payload.email.trim() || null,
      phone: payload.phone.trim() || null,
      linkedinUrl: payload.linkedinUrl.trim() || null,
      githubUrl: payload.githubUrl.trim() || null,
      portfolioUrl: payload.portfolioUrl.trim() || null,
      professionalSummary: payload.professionalSummary.trim() || null,
      resumeFileName: payload.resumeFileName ?? undefined,
      education: payload.education,
      experience: payload.experience,
      projects: payload.projects,
      skills: payload.skills,
      achievements: payload.achievements,
    },
  });

  return formatProfileRecord(row);
}

export async function extractProfileFromResumeBuffer(
  fileBuffer: Buffer,
  originalName: string,
  userId?: string,
  role: ProfileRole = "SDE"
): Promise<Omit<ProfileRecord, "userId"> & { userId?: string }> {
  let resumeText = "";
  try {
    resumeText = await extractText(fileBuffer);
  } catch (err) {
    console.warn("Profile PDF extraction notice:", err);
  }

  if (!resumeText || resumeText.trim().length < 5) {
    const cleanFileName = originalName ? originalName.replace(/\.[^/.]+$/, "") : "Candidate";
    resumeText = `${cleanFileName}\nSkills: Software Engineering, Problem Solving\nResume Document: Uploaded PDF`;
  }

  const parsed = await parseResume(resumeText);
  const extractedName =
    parsed.name && parsed.name !== "Candidate" ? parsed.name.trim() : "";

  const extractedData = {
    role,
    fullName: extractedName,
    email: parsed.email ? String(parsed.email).trim() : "",
    phone: parsed.phone ? String(parsed.phone).trim() : "",
    linkedinUrl: parsed.linkedin ? String(parsed.linkedin).trim() : "",
    githubUrl: parsed.github ? String(parsed.github).trim() : "",
    portfolioUrl: parsed.portfolio ? String(parsed.portfolio).trim() : "",
    professionalSummary: parsed.professionalSummary ? String(parsed.professionalSummary).trim() : "",
    resumeFileName: originalName || "resume.pdf",
    education: asEducationArray(parsed.education),
    experience: asExperienceArray(parsed.experience),
    projects: asProjectArray(parsed.projects),
    skills: asStringArray(parsed.skills),
    achievements: asStringArray(parsed.achievements),
  };

  if (!userId) {
    return extractedData;
  }

  const existing = await getProfileByUserId(userId, role);
  const merged: ProfilePayload = {
    userId,
    role,
    fullName: extractedData.fullName || existing?.fullName || "",
    email: extractedData.email || existing?.email || "",
    phone: extractedData.phone || existing?.phone || "",
    linkedinUrl: extractedData.linkedinUrl || existing?.linkedinUrl || "",
    githubUrl: extractedData.githubUrl || existing?.githubUrl || "",
    portfolioUrl: extractedData.portfolioUrl || existing?.portfolioUrl || "",
    professionalSummary:
      extractedData.professionalSummary || existing?.professionalSummary || "",
    resumeFileName: extractedData.resumeFileName,
    education:
      extractedData.education.length > 0 ? extractedData.education : existing?.education ?? [],
    experience:
      extractedData.experience.length > 0 ? extractedData.experience : existing?.experience ?? [],
    projects:
      extractedData.projects.length > 0 ? extractedData.projects : existing?.projects ?? [],
    skills: extractedData.skills.length > 0 ? extractedData.skills : existing?.skills ?? [],
    achievements:
      extractedData.achievements.length > 0
        ? extractedData.achievements
        : existing?.achievements ?? [],
  };

  try {
    return await upsertProfile(merged);
  } catch (dbErr) {
    console.warn("Profile DB upsert notice after resume extraction:", dbErr);
    return {
      ...merged,
      resumeFileName: merged.resumeFileName ?? null,
    };
  }
}
