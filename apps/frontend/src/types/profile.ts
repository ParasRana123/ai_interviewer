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
  userId: string;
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
  defaults?: { fullName?: string; email?: string }
): UserProfile {
  return {
    userId,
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
