import { GoogleGenerativeAI } from "@google/generative-ai";
import { RESUME_PARSER_PROMPT } from "../prompts/prompt";
import { ResumeSchema } from "../types/resume.schema";

function getGenerativeModel(modelName = "gemini-2.5-flash") {
  const apiKey = process.env.GEMINI_API_KEY || "";
  if (!apiKey) {
    return null;
  }
  const genai = new GoogleGenerativeAI(apiKey);
  return genai.getGenerativeModel({
    model: modelName,
    generationConfig: { responseMimeType: "application/json" },
  });
}

function splitYearRange(rawDuration?: string | null): { startYear: string; endYear: string } {
  if (!rawDuration) return { startYear: "", endYear: "" };
  const cleaned = rawDuration.trim();
  const matches = cleaned.match(/\b(19\d{2}|20\d{2}|present|current|ongoing|expected)\b/gi);
  if (!matches || matches.length === 0) {
    return { startYear: "", endYear: "" };
  }
  const startYear = matches[0] ?? "";
  const endYear = matches.length > 1 ? (matches[matches.length - 1] ?? "") : "";
  return { startYear, endYear };
}

function splitCityCountry(rawLocation?: string | null): { city: string; country: string } {
  if (!rawLocation) return { city: "", country: "" };
  const parts = rawLocation
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return { city: "", country: "" };
  if (parts.length === 1) return { city: parts[0] ?? "", country: "" };
  return {
    city: parts[0] ?? "",
    country: parts[parts.length - 1] ?? "",
  };
}

function normalizeUrl(rawUrl?: string | null, domainHint?: string): string | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (domainHint && !trimmed.toLowerCase().includes(domainHint)) return null;
  return `https://${trimmed.replace(/^\/+/, "")}`;
}

function extractUrlMatch(text: string, regex: RegExp): string | null {
  const match = text.match(regex);
  if (!match?.[0]) return null;
  return normalizeUrl(match[0]);
}

function extractSectionLines(text: string, sectionPattern: RegExp, stopPattern: RegExp): string[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const startIdx = lines.findIndex((line) => sectionPattern.test(line));
  if (startIdx === -1) return [];

  const collected: string[] = [];
  for (let i = startIdx + 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (!line) continue;
    if (stopPattern.test(line) && line.length < 45) break;
    collected.push(line);
  }
  return collected;
}

const SECTION_HEADER_PATTERN =
  /^(summary|professional summary|about|objective|profile|education|academic|experience|work experience|employment|internship|projects|personal projects|skills|technical skills|achievements|honors|awards|certifications)\b[:\s]*$/i;

function extractHeuristics(text: string) {
  const emailMatch = text.match(/[\w.-]+@[\w.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
  const linkedin = extractUrlMatch(text, /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w-]+/i);
  const github = extractUrlMatch(text, /(?:https?:\/\/)?(?:www\.)?github\.com\/[\w-]+/i);

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const name = lines.length > 0 && (lines[0]?.length ?? 0) < 60 ? lines[0] ?? "Candidate" : "Candidate";

  const summaryLines = extractSectionLines(
    text,
    /^(summary|professional summary|about|objective|profile)\b/i,
    SECTION_HEADER_PATTERN
  );
  const professionalSummary =
    summaryLines.length > 0 ? summaryLines.slice(0, 5).join(" ") : null;

  const eduLines = extractSectionLines(
    text,
    /^(education|academic background)\b/i,
    SECTION_HEADER_PATTERN
  );
  const education =
    eduLines.length > 0
      ? [
          {
            school: eduLines[0] ?? "",
            degree: eduLines[1] ?? "",
            major: "",
            ...splitYearRange(eduLines.join(" ")),
            gpa: eduLines.join(" ").match(/(?:gpa|cgpa)[:\s]*([0-9]+(?:\.[0-9]+)?(?:\s*\/\s*[0-9.]+)?)/i)?.[1] ?? "",
            relevantCoursework: [],
          },
        ]
      : [];

  const expLines = extractSectionLines(
    text,
    /^(experience|work experience|employment)\b/i,
    SECTION_HEADER_PATTERN
  );
  const experience =
    expLines.length > 0
      ? [
          {
            company: expLines[0] ?? "",
            role: expLines[1] ?? "",
            ...splitYearRange(expLines.slice(0, 3).join(" ")),
            city: "",
            country: "",
            description: expLines.slice(2, 6).join("\n"),
          },
        ]
      : [];

  const projLines = extractSectionLines(
    text,
    /^(projects|personal projects|key projects)\b/i,
    SECTION_HEADER_PATTERN
  );
  const projects =
    projLines.length > 0
      ? [
          {
            name: projLines[0] ?? "",
            ...splitYearRange(projLines.slice(0, 2).join(" ")),
            description: projLines.slice(1, 5).join("\n"),
            techStack: [],
          },
        ]
      : [];

  // Extract common tech skills
  const commonSkills = [
    "JavaScript",
    "TypeScript",
    "React",
    "Next.js",
    "Node.js",
    "Python",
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
    "Git",
    "HTML",
    "CSS",
    "TailwindCSS",
    "Express",
  ];
  const textLower = text.toLowerCase();
  const detectedSkills = commonSkills.filter((s) => textLower.includes(s.toLowerCase()));

  return {
    name: name || "Candidate",
    email: emailMatch ? emailMatch[0] : null,
    phone: phoneMatch ? phoneMatch[0] : null,
    linkedin,
    github,
    portfolio: null,
    professionalSummary,
    education,
    experience,
    projects,
    achievements: [],
    skills:
      detectedSkills.length > 0
        ? detectedSkills
        : ["Software Engineering", "Problem Solving", "Web Development"],
    codingProfiles: {
      leetcode: null,
      codeforces: null,
      codechef: null,
      hackerrank: null,
    },
  };
}

function normalizeEducationItem(item: any) {
  const years = splitYearRange(item?.duration);
  return {
    school: (item?.school || item?.institution || "").trim(),
    degree: (item?.degree || "").trim(),
    major: (item?.major || "").trim(),
    startYear: (item?.startYear || years.startYear || "").trim(),
    endYear: (item?.endYear || years.endYear || "").trim(),
    gpa: (item?.gpa || item?.cgpa || "").trim(),
    relevantCoursework: Array.isArray(item?.relevantCoursework) ? item.relevantCoursework : [],
  };
}

function normalizeExperienceItem(item: any) {
  const years = splitYearRange(item?.duration);
  const loc = splitCityCountry(item?.location);
  const desc = Array.isArray(item?.description)
    ? item.description.map((s: any) => String(s).trim()).filter(Boolean).join("\n")
    : typeof item?.description === "string"
    ? item.description.trim()
    : "";

  return {
    company: (item?.company || "").trim(),
    role: (item?.role || "").trim(),
    startYear: (item?.startYear || years.startYear || "").trim(),
    endYear: (item?.endYear || years.endYear || "").trim(),
    city: (item?.city || loc.city || "").trim(),
    country: (item?.country || loc.country || "").trim(),
    description: desc,
  };
}

function normalizeProjectItem(item: any) {
  const years = splitYearRange(item?.duration);
  const highlightsText = Array.isArray(item?.highlights)
    ? item.highlights.map((s: any) => String(s).trim()).filter(Boolean).join("\n")
    : "";
  const rawDescription = Array.isArray(item?.description)
    ? item.description.map((s: any) => String(s).trim()).filter(Boolean).join("\n")
    : typeof item?.description === "string"
    ? item.description.trim()
    : "";

  return {
    name: (item?.name || item?.title || "").trim(),
    startYear: (item?.startYear || years.startYear || "").trim(),
    endYear: (item?.endYear || years.endYear || "").trim(),
    description: rawDescription || highlightsText,
    techStack: Array.isArray(item?.techStack) ? item.techStack : [],
  };
}

export function normalizeParsedResume(parsedData: any, fallbackData: ReturnType<typeof extractHeuristics>) {
  const educationRaw = Array.isArray(parsedData?.education) ? parsedData.education : [];
  const experienceRaw = Array.isArray(parsedData?.experience) ? parsedData.experience : [];
  const projectsRaw = Array.isArray(parsedData?.projects) ? parsedData.projects : [];

  const normalizedEducation =
    educationRaw.length > 0 ? educationRaw.map(normalizeEducationItem) : fallbackData.education;
  const normalizedExperience =
    experienceRaw.length > 0 ? experienceRaw.map(normalizeExperienceItem) : fallbackData.experience;
  const normalizedProjects =
    projectsRaw.length > 0 ? projectsRaw.map(normalizeProjectItem) : fallbackData.projects;

  return {
    name: (typeof parsedData?.name === "string" && parsedData.name.trim()) || fallbackData.name,
    email: (typeof parsedData?.email === "string" && parsedData.email.trim()) || fallbackData.email,
    phone: (typeof parsedData?.phone === "string" && parsedData.phone.trim()) || fallbackData.phone,
    linkedin: normalizeUrl(parsedData?.linkedin, "linkedin.com") || fallbackData.linkedin,
    github: normalizeUrl(parsedData?.github, "github.com") || fallbackData.github,
    portfolio: normalizeUrl(parsedData?.portfolio) || fallbackData.portfolio,
    professionalSummary:
      (typeof parsedData?.professionalSummary === "string" && parsedData.professionalSummary.trim()) ||
      fallbackData.professionalSummary,
    education: normalizedEducation,
    experience: normalizedExperience,
    projects: normalizedProjects,
    achievements: Array.isArray(parsedData?.achievements) ? parsedData.achievements : fallbackData.achievements,
    skills:
      Array.isArray(parsedData?.skills) && parsedData.skills.length > 0
        ? parsedData.skills
        : fallbackData.skills,
    codingProfiles:
      parsedData?.codingProfiles && typeof parsedData.codingProfiles === "object" && !Array.isArray(parsedData.codingProfiles)
        ? parsedData.codingProfiles
        : fallbackData.codingProfiles,
  };
}

export async function parseResume(text: string) {
  const fallbackData = extractHeuristics(text);

  try {
    const apiKey = process.env.GEMINI_API_KEY || "";
    if (!apiKey) {
      console.warn("GEMINI_API_KEY not found, using heuristic resume extraction.");
      return fallbackData;
    }

    const prompt = `
           ${RESUME_PARSER_PROMPT}
           Resume Text:
           ${text}
        `;

    // Timeboxed LLM call (max 15 seconds) with fallback models
    const candidateModels = ["gemini-2.5-flash", "gemini-1.5-flash", "gemini-2.0-flash"];
    let content: string | null = null;

    for (const modelName of candidateModels) {
      try {
        const model = getGenerativeModel(modelName);
        if (!model) break;

        const generatePromise = model.generateContent(prompt).then((res) => res.response.text());
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("LLM parse timeout (15s)")), 15000)
        );

        content = await Promise.race([generatePromise, timeoutPromise]);
        if (content && content.trim()) {
          break;
        }
      } catch (err: any) {
        console.warn(`Gemini parse with ${modelName} notice:`, err?.message || err);
      }
    }

    if (!content) {
      return fallbackData;
    }

    let cleanContent = content.trim();
    if (cleanContent.startsWith("```")) {
      cleanContent = cleanContent.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    }

    let parsedData: any;
    try {
      parsedData = JSON.parse(cleanContent);
    } catch (err) {
      console.warn("LLM JSON Parse Notice, falling back to heuristics. Raw content:", content);
      return fallbackData;
    }

    const { success, data } = ResumeSchema.safeParse(parsedData);
    return normalizeParsedResume(success && data ? data : parsedData, fallbackData);
  } catch (llmErr: any) {
    console.warn("Gemini resume parsing notice:", llmErr?.message || llmErr);
    return fallbackData;
  }
}
