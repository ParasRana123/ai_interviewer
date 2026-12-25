export type DominantFlaw =
  | "INFLATED_METRICS"
  | "SKILL_HOARDING"
  | "TUTORIAL_PROJECTS"
  | "PASSIVE_EXPERIENCE"
  | "BARREN_SUBSTANCE"
  | "WALL_OF_TEXT"
  | "TITLE_INFLATION";

export interface ResumeSignals {
  candidateName: string | null;
  sourceLabel: string;
  wordCount: number;
  lineCount: number;
  email: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  schools: string[];
  gpas: string[];
  rolesAndCompanies: string[];
  projectNames: string[];
  skills: string[];
  metrics: string[];
  buzzwords: string[];
  weakBullets: string[];
  suspiciousLines: string[];
  formattingQuirks: string[];
  dominantFlaw: DominantFlaw;
  fingerprintHash: number;
}

const KNOWN_BUZZWORDS = [
  "passionate",
  "fast learner",
  "quick learner",
  "team player",
  "hardworking",
  "self-starter",
  "detail-oriented",
  "results-driven",
  "synergy",
  "synergistic",
  "spearheaded",
  "leveraged",
  "dynamic",
  "innovative",
  "proactive",
  "visionary",
  "thought leader",
  "go-getter",
  "scalable",
  "ai-powered",
  "cutting-edge",
];

const CLICHE_PROJECT_REGEX =
  /\b(to[-\s]?do|task manager|weather|netflix|spotify|instagram|airbnb|uber|clone|e[-\s]?commerce|shopping cart|chatbot|chat[-\s]?bot|calculator|tic[-\s]?tac[-\s]?toe|portfolio|blog app|expense tracker)\b/i;

const SECTION_STOP_REGEX =
  /^(summary|professional summary|about|objective|profile|education|academic|experience|work experience|employment|internship|projects|personal projects|key projects|skills|technical skills|achievements|honors|awards|certifications|target track)\b[:\s]*$/i;

function djb2Hash(input: string): number {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function cleanLine(line: string): string {
  return line.replace(/^[-*•\u2022]\s*/, "").replace(/\s+/g, " ").trim();
}

function collectSection(lines: string[], headerRegex: RegExp, maxLines = 12): string[] {
  const idx = lines.findIndex((line) => headerRegex.test(line.replace(/[:\s]+$/, "")));
  if (idx === -1) return [];
  const collected: string[] = [];
  for (let i = idx + 1; i < lines.length && collected.length < maxLines; i++) {
    const raw = lines[i] ?? "";
    if (!raw) continue;
    if (SECTION_STOP_REGEX.test(raw.replace(/[:\s]+$/, "")) && raw.length < 45) {
      break;
    }
    collected.push(raw);
  }
  return collected;
}

function extractCandidateName(lines: string[]): string | null {
  for (const raw of lines.slice(0, 4)) {
    const cleaned = raw.replace(/^(name|candidate)\s*:\s*/i, "").trim();
    if (
      cleaned &&
      cleaned.length >= 2 &&
      cleaned.length <= 45 &&
      !/@|https?:\/\/|linkedin\.com|github\.com|\d{4}/i.test(cleaned) &&
      !SECTION_STOP_REGEX.test(cleaned)
    ) {
      return cleaned;
    }
  }
  return null;
}

function extractSkills(lines: string[], fullText: string): string[] {
  const skillSection = collectSection(
    lines,
    /^(skills|technical skills|core competencies|tech stack)\b/i,
    8
  );
  const fromSection = skillSection
    .join(", ")
    .split(/[,|•/\n]+/)
    .map((s) => s.replace(/^[\w\s]+:\s*/, "").trim())
    .filter((s) => s.length >= 1 && s.length <= 32);

  if (fromSection.length > 0) {
    return Array.from(new Set(fromSection));
  }

  const fallbackTokens = [
    "JavaScript",
    "TypeScript",
    "React",
    "Next.js",
    "Node.js",
    "Python",
    "PyTorch",
    "TensorFlow",
    "Java",
    "C++",
    "Go",
    "Rust",
    "SQL",
    "PostgreSQL",
    "MongoDB",
    "Docker",
    "Kubernetes",
    "AWS",
    "Spark",
    "Kafka",
    "Airflow",
    "Git",
    "HTML",
    "CSS",
    "VS Code",
    "MS Word",
    "Excel",
  ];
  const lower = fullText.toLowerCase();
  return fallbackTokens.filter((token) => lower.includes(token.toLowerCase()));
}

function extractProjectNames(lines: string[]): string[] {
  const projLines = collectSection(
    lines,
    /^(projects|personal projects|key projects|academic projects)\b/i,
    14
  );
  const names: string[] = [];

  for (const line of projLines) {
    const cleaned = cleanLine(line);
    if (!cleaned) continue;
    // Title-style lines before dash/pipe/paren or short standalone lines
    const beforeSep = cleaned.split(/\s+[—–-]\s+|\s+\|\s+|\s+\(/)[0]?.trim() ?? "";
    const candidate = beforeSep || cleaned;
    if (
      candidate.length >= 3 &&
      candidate.length <= 65 &&
      candidate.split(/\s+/).length <= 8 &&
      !/^(built|developed|created|implemented|designed|used|leveraged|worked)\b/i.test(candidate)
    ) {
      names.push(candidate);
    } else if (CLICHE_PROJECT_REGEX.test(cleaned)) {
      names.push(cleaned.slice(0, 60));
    }
    if (names.length >= 5) break;
  }

  if (names.length === 0) {
    for (const line of lines) {
      const cleaned = cleanLine(line);
      if (CLICHE_PROJECT_REGEX.test(cleaned) && cleaned.length <= 120) {
        names.push(cleaned.split(/\s+[—–-]\s+/)[0]?.trim() || cleaned.slice(0, 55));
      }
      if (names.length >= 3) break;
    }
  }

  return Array.from(new Set(names));
}

function extractRolesAndCompanies(lines: string[]): string[] {
  const expLines = collectSection(
    lines,
    /^(experience|work experience|employment|internships?)\b/i,
    14
  );
  const items: string[] = [];
  for (const line of expLines) {
    const cleaned = cleanLine(line);
    if (!cleaned || cleaned.length > 90) continue;
    if (
      /\b(at|intern|engineer|developer|analyst|scientist|architect|founder|ceo|cto|lead|manager|associate)\b/i.test(
        cleaned
      ) &&
      !/^(worked on|helped|assisted|responsible for|built|improved|migrated)\b/i.test(cleaned)
    ) {
      items.push(cleaned.replace(/\([^)]*\)/g, "").trim());
    }
    if (items.length >= 4) break;
  }
  return Array.from(new Set(items.filter(Boolean)));
}

function extractSchoolsAndGpas(lines: string[], fullText: string): { schools: string[]; gpas: string[] } {
  const eduLines = collectSection(lines, /^(education|academic|academics)\b/i, 8);
  const schools: string[] = [];
  for (const line of eduLines) {
    const cleaned = cleanLine(line);
    if (
      cleaned &&
      cleaned.length <= 90 &&
      /\b(university|institute|college|school|iit|nit|iiit|mit|stanford|bits|b\.tech|b\.e\.|b\.s\.|m\.s\.|m\.tech|bachelor|master)\b/i.test(
        cleaned
      )
    ) {
      schools.push(cleaned);
    }
    if (schools.length >= 3) break;
  }

  const gpaMatches = fullText.match(/(?:cgpa|gpa)\s*[:=]?\s*[0-9]+(?:\.[0-9]+)?(?:\s*\/\s*[0-9.]+)?/gi) ?? [];
  return {
    schools: Array.from(new Set(schools)),
    gpas: Array.from(new Set(gpaMatches.map((g) => g.trim()))),
  };
}

export function extractResumeSignals(text: string, sourceLabel = "Uploaded Resume"): ResumeSignals {
  const normalized = text.trim();
  const lines = normalized
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const words = normalized.split(/\s+/).filter(Boolean);

  const candidateName = extractCandidateName(lines);
  const email = normalized.match(/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/)?.[0] ?? null;
  const githubUrl = normalized.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[\w-]+/i)?.[0] ?? null;
  const linkedinUrl =
    normalized.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w-]+/i)?.[0] ?? null;

  const { schools, gpas } = extractSchoolsAndGpas(lines, normalized);
  const rolesAndCompanies = extractRolesAndCompanies(lines);
  const projectNames = extractProjectNames(lines);
  const skills = extractSkills(lines, normalized);
  const metrics = Array.from(
    new Set((normalized.match(/\b\d+(?:\.\d+)?%|\b\d{1,3}(?:,\d{3})+\+?|\b\d+[kKmMbB]\+?/g) ?? []).slice(0, 6))
  );

  const lowerText = normalized.toLowerCase();
  const buzzwords = KNOWN_BUZZWORDS.filter((b) => lowerText.includes(b));

  const weakBullets: string[] = [];
  const suspiciousLines: string[] = [];

  for (const raw of lines) {
    const cleaned = cleanLine(raw);
    if (cleaned.length < 18 || cleaned.length > 210) continue;

    if (/^(worked on|helped|assisted|responsible for|participated in|involved in|familiar with)\b/i.test(cleaned)) {
      weakBullets.push(cleaned);
    }
    if (
      /\b\d{2,4}%\b/.test(cleaned) ||
      CLICHE_PROJECT_REGEX.test(cleaned) ||
      KNOWN_BUZZWORDS.some((b) => cleaned.toLowerCase().includes(b))
    ) {
      suspiciousLines.push(cleaned);
    }
  }

  const formattingQuirks: string[] = [];
  if (words.length < 130) formattingQuirks.push(`ultra-sparse (${words.length} words total)`);
  if (words.length > 620) formattingQuirks.push(`wall-of-text bloat (${words.length} words)`);
  if (skills.length >= 16) formattingQuirks.push(`kitchen-sink skill dump (${skills.length} tools listed)`);
  if (/\b(ms word|microsoft word|powerpoint|vs code|notepad|canva)\b/i.test(normalized)) {
    formattingQuirks.push("lists basic desktop/editor tools as technical skills");
  }
  if (!githubUrl && projectNames.length > 0) {
    formattingQuirks.push("lists technical projects without a single verifiable GitHub link");
  }
  if (email && /@gmail\.com|@yahoo\.com|@hotmail\.com/i.test(email) && /\d{2,}/.test(email)) {
    formattingQuirks.push(`numbered personal email (${email})`);
  }

  // Decide dominant flaw tailored to THIS resume
  let dominantFlaw: DominantFlaw = "PASSIVE_EXPERIENCE";
  const hasHighPercent = metrics.some((m) => /\b([5-9]\d|\d{3,})%/.test(m));
  const hasTitleInflation = /\b(founder|ceo|cto|chief|visionary|architect|lead engineer)\b/i.test(
    rolesAndCompanies.join(" ") || normalized
  );
  const clicheCount = projectNames.filter((p) => CLICHE_PROJECT_REGEX.test(p)).length;

  if (
    words.length < 65 &&
    projectNames.length === 0 &&
    rolesAndCompanies.length === 0 &&
    metrics.length === 0
  ) {
    dominantFlaw = "BARREN_SUBSTANCE";
  } else if (hasHighPercent && metrics.length >= 1) {
    dominantFlaw = "INFLATED_METRICS";
  } else if (hasTitleInflation && rolesAndCompanies.length <= 2) {
    dominantFlaw = "TITLE_INFLATION";
  } else if (clicheCount >= 1) {
    dominantFlaw = "TUTORIAL_PROJECTS";
  } else if (skills.length >= 15) {
    dominantFlaw = "SKILL_HOARDING";
  } else if (words.length > 620) {
    dominantFlaw = "WALL_OF_TEXT";
  }

  return {
    candidateName,
    sourceLabel,
    wordCount: words.length,
    lineCount: lines.length,
    email,
    githubUrl,
    linkedinUrl,
    schools,
    gpas,
    rolesAndCompanies,
    projectNames,
    skills,
    metrics,
    buzzwords,
    weakBullets: weakBullets.slice(0, 5),
    suspiciousLines: Array.from(new Set(suspiciousLines)).slice(0, 6),
    formattingQuirks,
    dominantFlaw,
    fingerprintHash: djb2Hash(`${normalized.slice(0, 2000)}::${sourceLabel}`),
  };
}
