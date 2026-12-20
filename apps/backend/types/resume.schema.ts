import { z } from "zod";

const nullableText = z
  .string()
  .nullable()
  .optional()
  .transform((val) => (typeof val === "string" ? val.trim() || null : null));

const stringOrArrayText = z
  .union([z.string(), z.array(z.string())])
  .nullish()
  .transform((val) => {
    if (Array.isArray(val)) {
      return val.map((item) => item.trim()).filter(Boolean).join("\n");
    }
    return typeof val === "string" ? val.trim() : "";
  });

export const EducationSchema = z.object({
  school: nullableText,
  institution: nullableText,
  degree: nullableText,
  major: nullableText,
  startYear: nullableText,
  endYear: nullableText,
  gpa: nullableText,
  cgpa: nullableText,
  duration: nullableText,
  relevantCoursework: z
    .array(z.string())
    .nullish()
    .transform((val) => val ?? []),
});

export const ExperienceSchema = z.object({
  company: nullableText,
  role: nullableText,
  startYear: nullableText,
  endYear: nullableText,
  city: nullableText,
  country: nullableText,
  duration: nullableText,
  location: nullableText,
  description: stringOrArrayText,
});

export const ProjectSchema = z.object({
  name: nullableText,
  title: nullableText,
  startYear: nullableText,
  endYear: nullableText,
  description: stringOrArrayText,
  techStack: z
    .array(z.string())
    .nullish()
    .transform((val) => val ?? []),
  highlights: z
    .array(z.string())
    .nullish()
    .transform((val) => val ?? []),
});

export const ResumeSchema = z.object({
  name: nullableText,
  email: nullableText,
  phone: nullableText,
  linkedin: nullableText,
  github: nullableText,
  portfolio: nullableText,
  professionalSummary: nullableText,
  education: z
    .array(EducationSchema)
    .nullish()
    .transform((val) => val ?? []),
  experience: z
    .array(ExperienceSchema)
    .nullish()
    .transform((val) => val ?? []),
  projects: z
    .array(ProjectSchema)
    .nullish()
    .transform((val) => val ?? []),
  achievements: z
    .array(z.string())
    .nullish()
    .transform((val) => val ?? []),
  skills: z
    .array(z.string())
    .nullish()
    .transform((val) => val ?? []),
  codingProfiles: z
    .object({
      leetcode: z
        .object({
          profileUrl: nullableText,
          rating: nullableText,
          rank: nullableText,
          solvedProblems: nullableText,
        })
        .nullish(),
      codeforces: z
        .object({
          profileUrl: nullableText,
          rating: nullableText,
          rank: nullableText,
          maxRating: nullableText,
        })
        .nullish(),
      codechef: z
        .object({
          profileUrl: nullableText,
          rating: nullableText,
          stars: nullableText,
        })
        .nullish(),
      hackerrank: z
        .object({
          profileUrl: nullableText,
          badges: z
            .array(z.string())
            .nullish()
            .transform((val) => val ?? []),
        })
        .nullish(),
    })
    .nullish()
    .transform((val) => val ?? {}),
});

export const ProfileEducationInputSchema = z.object({
  school: z.string().default(""),
  degree: z.string().default(""),
  major: z.string().default(""),
  startYear: z.string().default(""),
  endYear: z.string().default(""),
  gpa: z.string().default(""),
});

export const ProfileExperienceInputSchema = z.object({
  company: z.string().default(""),
  role: z.string().default(""),
  startYear: z.string().default(""),
  endYear: z.string().default(""),
  city: z.string().default(""),
  country: z.string().default(""),
  description: z.string().default(""),
});

export const ProfileProjectInputSchema = z.object({
  name: z.string().default(""),
  startYear: z.string().default(""),
  endYear: z.string().default(""),
  description: z.string().default(""),
  techStack: z.array(z.string()).default([]),
});

export const PROFILE_ROLES = ["SDE", "ML", "DATA_ENGINEER"] as const;
export const ProfileRoleSchema = z.enum(PROFILE_ROLES);
export type ProfileRole = z.infer<typeof ProfileRoleSchema>;

export const ProfilePayloadSchema = z.object({
  userId: z.string().min(1, "userId is required"),
  role: ProfileRoleSchema.default("SDE"),
  fullName: z.string().optional().default(""),
  email: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  linkedinUrl: z.string().optional().default(""),
  githubUrl: z.string().optional().default(""),
  portfolioUrl: z.string().optional().default(""),
  professionalSummary: z.string().optional().default(""),
  resumeFileName: z.string().nullable().optional(),
  education: z.array(ProfileEducationInputSchema).default([]),
  experience: z.array(ProfileExperienceInputSchema).default([]),
  projects: z.array(ProfileProjectInputSchema).default([]),
  skills: z.array(z.string()).default([]),
  achievements: z.array(z.string()).default([]),
});

export const INTERVIEWER_STYLES = ["FRIENDLY", "REALISTIC", "TOUGH"] as const;
export const InterviewerStyleSchema = z.enum(INTERVIEWER_STYLES);
export type InterviewerStyle = z.infer<typeof InterviewerStyleSchema>;

export const INTERVIEW_DURATIONS = [15, 30, 45] as const;

export const CreateInterviewFromProfileSchema = z.object({
  userId: z.string().trim().max(128).optional(),
  role: ProfileRoleSchema.default("SDE"),
  targetRole: z.string().trim().max(120).optional().default(""),
  durationMinutes: z
    .number()
    .int()
    .refine((v) => v === 15 || v === 30 || v === 45, {
      message: "Duration must be 15, 30, or 45 minutes",
    })
    .default(30),
  interviewerStyle: InterviewerStyleSchema.default("REALISTIC"),
  fullName: z.string().trim().min(1, "Full name is required"),
  email: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  linkedinUrl: z.string().optional().default(""),
  githubUrl: z.string().optional().default(""),
  portfolioUrl: z.string().optional().default(""),
  professionalSummary: z.string().optional().default(""),
  education: z.array(ProfileEducationInputSchema).default([]),
  experience: z.array(ProfileExperienceInputSchema).default([]),
  projects: z.array(ProfileProjectInputSchema).default([]),
  skills: z.array(z.string()).default([]),
  achievements: z.array(z.string()).default([]),
});

export type Resume = z.infer<typeof ResumeSchema>;
export type ProfilePayload = z.infer<typeof ProfilePayloadSchema>;
export type CreateInterviewFromProfilePayload = z.infer<typeof CreateInterviewFromProfileSchema>;
