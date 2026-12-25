import { z } from "zod";
import { ProfileRoleSchema } from "./resume.schema";

export const ROAST_PERSONAS = [
  "SCORCHED_EARTH",
  "STAFF_ENGINEER",
  "TIRED_RECRUITER",
] as const;

export const RoastPersonaSchema = z.enum(ROAST_PERSONAS);
export type RoastPersona = z.infer<typeof RoastPersonaSchema>;

export const RoastSectionItemSchema = z.object({
  section: z.string().trim().min(1),
  verdict: z.string().trim().min(1),
  roast: z.string().trim().min(1),
});

export const LineCrimeSchema = z.object({
  quote: z.string().trim().min(1),
  crime: z.string().trim().min(1),
  burn: z.string().trim().min(1),
});

export const BuzzwordItemSchema = z.object({
  phrase: z.string().trim().min(1),
  translation: z.string().trim().min(1),
});

export const ResumeRoastSchema = z.object({
  headline: z.string().trim().min(1),
  verdictBadge: z.string().trim().min(1),
  survivalScore: z.number().min(0).max(100),
  cringeMeter: z.number().min(0).max(100),
  openingMonologue: z.string().trim().min(1),
  sectionRoasts: z.array(RoastSectionItemSchema).min(1),
  lineByLineCrimeScene: z.array(LineCrimeSchema).min(1),
  buzzwordGraveyard: z.array(BuzzwordItemSchema).min(1),
  redFlags: z.array(z.string().trim().min(1)).min(1),
  finalPartingShot: z.string().trim().min(1),
});

export type ResumeRoastCore = z.infer<typeof ResumeRoastSchema>;

export interface ResumeRoastResult extends ResumeRoastCore {
  sourceLabel: string;
  persona: RoastPersona;
  generatedAt: string;
}

export const RoastProfileRequestSchema = z.object({
  userId: z.string().trim().min(1, "userId is required"),
  role: ProfileRoleSchema.default("SDE"),
  persona: RoastPersonaSchema.default("SCORCHED_EARTH"),
});

export const RoastTextRequestSchema = z.object({
  resumeText: z
    .string()
    .trim()
    .min(40, "Paste at least 40 characters of resume content so there is something to roast.")
    .max(25000, "Resume text exceeds the 25,000 character limit."),
  persona: RoastPersonaSchema.default("SCORCHED_EARTH"),
  label: z.string().trim().max(120).optional(),
});
