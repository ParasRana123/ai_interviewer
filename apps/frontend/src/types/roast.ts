export type RoastPersona = "SCORCHED_EARTH" | "STAFF_ENGINEER" | "TIRED_RECRUITER";

export interface RoastPersonaMeta {
  id: RoastPersona;
  label: string;
  tagline: string;
  badge: string;
}

export const ROAST_PERSONAS: RoastPersonaMeta[] = [
  {
    id: "SCORCHED_EARTH",
    label: "Scorched Earth",
    tagline: "Zero mercy comedy roast. Buzzwords, padding, and delusions incinerated.",
    badge: "Default",
  },
  {
    id: "STAFF_ENGINEER",
    label: "Staff Engineer",
    tagline: "Sleep-deprived Principal Engineer exposing fake scale and tutorial clones.",
    badge: "Tech Snark",
  },
  {
    id: "TIRED_RECRUITER",
    label: "Tired Recruiter",
    tagline: "6-second HR skim with five coffees and a trigger-happy Reject button.",
    badge: "6s Skim",
  },
];

export interface RoastSectionItem {
  section: string;
  verdict: string;
  roast: string;
}

export interface LineCrimeItem {
  quote: string;
  crime: string;
  burn: string;
}

export interface BuzzwordTranslation {
  phrase: string;
  translation: string;
}

export interface ResumeRoast {
  headline: string;
  verdictBadge: string;
  survivalScore: number;
  cringeMeter: number;
  openingMonologue: string;
  sectionRoasts: RoastSectionItem[];
  lineByLineCrimeScene: LineCrimeItem[];
  buzzwordGraveyard: BuzzwordTranslation[];
  redFlags: string[];
  finalPartingShot: string;
  sourceLabel: string;
  persona: RoastPersona;
  generatedAt: string;
}
