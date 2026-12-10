export type ProfileRole = "SDE" | "ML" | "DATA_ENGINEER";

export interface ProfileRoleMeta {
  id: ProfileRole;
  label: string;
  resumeLabel: string;
  description: string;
}

export const PROFILE_ROLE_OPTIONS: ProfileRoleMeta[] = [
  {
    id: "SDE",
    label: "SDE Profile",
    resumeLabel: "SDE Resume",
    description: "Software Development & Full-Stack Engineering",
  },
  {
    id: "ML",
    label: "ML Profile",
    resumeLabel: "ML Resume",
    description: "Machine Learning, AI & Deep Learning",
  },
  {
    id: "DATA_ENGINEER",
    label: "Data Engineer",
    resumeLabel: "Data Engineer Resume",
    description: "Data Pipelines, Warehousing & Distributed ETL",
  },
];

export interface EducationEntry {
  school: string;
  degree: string;
  major: string;
  startYear: string;
  endYear: string;
  gpa: string;
}

export interface ExperienceEntry {
  company: string;
  role: string;
  startYear: string;
  endYear: string;
  city: string;
  country: string;
  description: string;
}

export interface ProjectEntry {
  name: string;
  startYear: string;
  endYear: string;
  description: string;
  techStack: string[];
}

export interface UserProfile {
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
  education: EducationEntry[];
  experience: ExperienceEntry[];
  projects: ProjectEntry[];
  skills: string[];
  achievements: string[];
  updatedAt?: string;
}

export type ProfileMap = Record<ProfileRole, UserProfile | null>;

export function createEmptyEducation(): EducationEntry {
  return {
    school: "",
    degree: "",
    major: "",
    startYear: "",
    endYear: "",
    gpa: "",
  };
}

export function createEmptyExperience(): ExperienceEntry {
  return {
    company: "",
    role: "",
    startYear: "",
    endYear: "",
    city: "",
    country: "",
    description: "",
  };
}

export function createEmptyProject(): ProjectEntry {
  return {
    name: "",
    startYear: "",
    endYear: "",
    description: "",
    techStack: [],
  };
}

export function createEmptyProfile(
  userId: string,
  role: ProfileRole = "SDE",
  defaults?: { fullName?: string; email?: string }
): UserProfile {
  return {
    userId,
    role,
    fullName: defaults?.fullName ?? "",
    email: defaults?.email ?? "",
    phone: "",
    linkedinUrl: "",
    githubUrl: "",
    portfolioUrl: "",
    professionalSummary: "",
    resumeFileName: null,
    education: [],
    experience: [],
    projects: [],
    skills: [],
    achievements: [],
  };
}

export function isRoleProfileConfigured(profile: UserProfile | null | undefined): boolean {
  if (!profile) return false;
  return Boolean(
    profile.id ||
      profile.resumeFileName ||
      profile.professionalSummary.trim() ||
      profile.phone.trim() ||
      profile.linkedinUrl.trim() ||
      profile.education.length > 0 ||
      profile.experience.length > 0 ||
      profile.projects.length > 0 ||
      profile.skills.length > 0 ||
      profile.achievements.length > 0
  );
}
