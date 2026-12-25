import { GoogleGenerativeAI } from "@google/generative-ai";
import { buildResumeRoastPrompt } from "../prompts/roast.prompt";
import {
  ResumeRoastSchema,
  type ResumeRoastCore,
  type ResumeRoastResult,
  type RoastPersona,
} from "../types/roast.schema";
import type { ProfileRecord } from "./profile.service";

const CANDIDATE_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"];
const ROAST_TIMEOUT_MS = 25_000;

const BUZZWORD_TRANSLATIONS: Array<{ pattern: RegExp; label: string; translation: string }> = [
  {
    pattern: /\bpassionate\b/i,
    label: "Passionate",
    translation: "Has zero production scars yet, so enthusiasm is doing 100% of the heavy lifting.",
  },
  {
    pattern: /\bfast learner\b|\bquick learner\b/i,
    label: "Fast learner",
    translation: "Does not know half the stack listed below, planning to panic-watch YouTube on week one.",
  },
  {
    pattern: /\bspearheaded\b/i,
    label: "Spearheaded",
    translation: "Created the Jira ticket and attended two standups while someone else wrote the hard part.",
  },
  {
    pattern: /\bleveraged\b/i,
    label: "Leveraged",
    translation: "Imported a library with `npm install` or `pip install` and felt like Tony Stark.",
  },
  {
    pattern: /\bteam player\b/i,
    label: "Team player",
    translation: "Merged PRs on Friday at 5 PM and blamed the linter.",
  },
  {
    pattern: /\bdetail[-\s]?oriented\b/i,
    label: "Detail-oriented",
    translation: "Spent four hours picking a VS Code theme and still left inconsistent bullet formatting.",
  },
  {
    pattern: /\bresults[-\s]?driven\b|\bself[-\s]?starter\b/i,
    label: "Results-driven / Self-starter",
    translation: "ChatGPT wrote this summary after reading three LinkedIn influencer posts.",
  },
  {
    pattern: /\bscalable\b|\bhigh[-\s]?performance\b/i,
    label: "Scalable / High-performance",
    translation: "Survived 4 concurrent requests on localhost without crashing immediately.",
  },
  {
    pattern: /\bai[-\s]?powered\b|\bllm\b|\bgen(?:erative)?\s*ai\b/i,
    label: "AI-powered",
    translation: "Sent a `fetch()` call to a hosted API and wrapped a textarea around the response.",
  },
  {
    pattern: /\bfull[-\s]?stack\b/i,
    label: "Full-Stack",
    translation: "Knows React state and can copy-paste an Express route without crying.",
  },
];

const CLICHE_PROJECTS: Array<{ pattern: RegExp; roastName: string; burn: string }> = [
  {
    pattern: /\bto[-\s]?do\b|\btask manager\b/i,
    roastName: "To-Do / Task App",
    burn: "Congratulations on reinventing Post-it notes in React for the 40 millionth time on GitHub.",
  },
  {
    pattern: /\bweather\b/i,
    roastName: "Weather App",
    burn: "Nothing screams 'hire me at $180k' quite like calling OpenWeatherMap and displaying a cloud icon.",
  },
  {
    pattern: /\bnetflix\b|\bspotify\b|\binstagram\b|\bairbnb\b|\buber\b.*\bclone\b|\bclone\b/i,
    roastName: "Big-Tech Clone",
    burn: "Calling a CSS grid and three mock JSON cards a 'Netflix Clone' should legally count as identity theft.",
  },
  {
    pattern: /\be[-\s]?commerce\b|\bshopping cart\b/i,
    roastName: "E-Commerce Store",
    burn: "Let me guess: four sneaker photos, a Stripe test key, and zero inventory locking.",
  },
  {
    pattern: /\bchatbot\b|\bchat[-\s]?bot\b|\bpdf\s*qa\b|\brag\b/i,
    roastName: "AI Chatbot / PDF Wrapper",
    burn: "Another weekend OpenAI wrapper masquerading as original machine learning research.",
  },
  {
    pattern: /\bportfolio\b/i,
    roastName: "Personal Portfolio Website",
    burn: "Listing your own resume website as a major software project is basically printing a selfie on your passport.",
  },
];

function getRoastModel(modelName: string) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const genai = new GoogleGenerativeAI(apiKey);
  return genai.getGenerativeModel({
    model: modelName,
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.95,
    },
  });
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 25;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("```")) return trimmed;
  return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
}

function cleanCandidateLine(line: string): string {
  return line.replace(/^[-*•\u2022]\s*/, "").replace(/\s+/g, " ").trim();
}

function detectFirstLineName(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const first = lines[0] ?? "";
  if (first && first.length <= 45 && !/@|http|summary|resume|education|skills/i.test(first)) {
    return first.replace(/^(name|candidate)\s*:\s*/i, "").trim();
  }
  return "This Candidate";
}

function pickSuspectLines(text: string): Array<{ quote: string; crime: string; burn: string }> {
  const rawLines = text
    .split(/\r?\n/)
    .map(cleanCandidateLine)
    .filter((l) => l.length >= 18 && l.length <= 220);

  const crimes: Array<{ quote: string; crime: string; burn: string }> = [];

  for (const line of rawLines) {
    if (crimes.length >= 5) break;

    const pctMatch = line.match(/\b(\d{2,4})%\b/);
    if (pctMatch) {
      crimes.push({
        quote: line,
        crime: "Source: Trust Me Bro",
        burn: `Dropping "${pctMatch[0]}" with zero baseline, sample size, or monitoring screenshot means you either divided by zero or guessed based on vibes.`,
      });
      continue;
    }

    if (/^(worked on|helped|assisted|responsible for|participated in|involved in)\b/i.test(line)) {
      crimes.push({
        quote: line,
        crime: "Passive Bystander Syndrome",
        burn: `"${line.split(" ").slice(0, 3).join(" ")}" reads like you held the coffee cup while actual engineers pushed commits to production.`,
      });
      continue;
    }

    const cliche = CLICHE_PROJECTS.find((item) => item.pattern.test(line));
    if (cliche) {
      crimes.push({
        quote: line,
        crime: `Tutorial Relic (${cliche.roastName})`,
        burn: cliche.burn,
      });
      continue;
    }

    if (/\b(passionate|fast learner|hardworking|team player|synergy|dynamic|self-starter)\b/i.test(line)) {
      crimes.push({
        quote: line,
        crime: "Corporate Mad Libs",
        burn: "Congratulations, you managed to write an entire sentence without conveying a single verifiable technical fact.",
      });
    }
  }

  if (crimes.length === 0) {
    const fallbackLines = rawLines.slice(0, 3);
    for (const line of fallbackLines) {
      crimes.push({
        quote: line,
        crime: "Weaponized Vagueness",
        burn: "This reads like it was phrased to survive an interrogation without technically committing to knowing anything.",
      });
    }
  }

  if (crimes.length === 0) {
    crimes.push({
      quote: text.slice(0, 110).trim() || "Blank existential void",
      crime: "Witness Protection Formatting",
      burn: "There is barely enough substance here to roast—it looks like you uploaded a grocery receipt and hoped ATS wouldn't notice.",
    });
  }

  return crimes;
}

export function buildHeuristicRoast(
  text: string,
  sourceLabel = "Uploaded Resume",
  persona: RoastPersona = "SCORCHED_EARTH"
): ResumeRoastResult {
  const name = detectFirstLineName(text);
  const words = text.trim().split(/\s+/).filter(Boolean);
  const matchedBuzzwords = BUZZWORD_TRANSLATIONS.filter((b) => b.pattern.test(text));
  const matchedCliches = CLICHE_PROJECTS.filter((c) => c.pattern.test(text));
  const pctMatches = text.match(/\b\d{2,4}%\b/g) ?? [];
  const hasGmail = /@gmail\.com\b/i.test(text);
  const hasGitOrOfficeSkills = /\b(ms word|microsoft word|powerpoint|vs code|git|html|css)\b/i.test(text);
  const lineCrimes = pickSuspectLines(text);

  const cringeMeter = clampScore(
    48 +
      matchedBuzzwords.length * 8 +
      matchedCliches.length * 9 +
      Math.min(pctMatches.length, 4) * 5 +
      (hasGitOrOfficeSkills ? 7 : 0)
  );
  const survivalScore = clampScore(Math.max(7, 46 - Math.round(cringeMeter * 0.35)));

  const buzzwordGraveyard =
    matchedBuzzwords.length > 0
      ? matchedBuzzwords.slice(0, 6).map((b) => ({
          phrase: b.label,
          translation: b.translation,
        }))
      : [
          {
            phrase: hasGitOrOfficeSkills ? "HTML / CSS / Git / VS Code" : "Generic Tech Soup",
            translation:
              "Padding the skills block with tools every intern learns before lunch on day one.",
          },
          {
            phrase: words.length < 180 ? "Minimalist Empty Space" : "Wall of Text",
            translation:
              words.length < 180
                ? "Couldn't think of achievements, so the whitespace is doing the heavy lifting."
                : "Threw every acronym from Stack Overflow onto the page praying one sticks.",
          },
          {
            phrase: "Problem Solving",
            translation: "Solved two LeetCode Easy problems and put it in bold.",
          },
        ];

  const personaOpener =
    persona === "STAFF_ENGINEER"
      ? `${name}'s resume reads like someone read one distributed systems blog post, installed Docker once, and immediately started cosplaying as a Principal Architect.`
      : persona === "TIRED_RECRUITER"
      ? `Congratulations, ${name}—in the 6 seconds it takes a recruiter to skim this before closing the tab, you somehow triggered every buzzword alarm in HR.`
      : `${name} really submitted ${sourceLabel} thinking hiring managers wouldn't notice it's 70% LinkedIn adjectives and 30% prayers.`;

  const monologueSecondParagraph =
    matchedCliches.length > 0
      ? `Between ${matchedCliches.map((c) => c.roastName).join(" and ")}, this document feels less like an engineering track record and more like a YouTube playlist called "Get Hired in 30 Days."`
      : words.length > 550
      ? `At ${words.length} words, you didn't write a resume—you wrote a hostage ransom note padded with every acronym you once overheard in a lecture hall.`
      : `There are only ${words.length} words here, yet somehow half of them are filler phrases desperately trying to disguise side quests as production engineering.`;

  const sectionRoasts = [
    {
      section: "Overall First Impression",
      verdict: cringeMeter >= 75 ? "Immediate Quarantine" : "Mildly Hazardous",
      roast: `${words.length} words of pure career gamble. ${
        pctMatches.length > 0
          ? `Tossing around metrics like ${pctMatches.slice(0, 3).join(", ")} without context makes it look like a random number generator wrote your bullet points.`
          : "Not a single believable production battle scar in sight—just hopeful verbs clinging together."
      }`,
    },
    {
      section: "Projects & Experience",
      verdict: matchedCliches.length > 0 ? "Tutorial Prison" : "Suspiciously Vague",
      roast:
        matchedCliches.length > 0
          ? matchedCliches
              .slice(0, 2)
              .map((c) => `${c.roastName}: ${c.burn}`)
              .join(" ")
          : "Every bullet sounds carefully worded so an interviewer can't tell whether you built the entire service or just fixed one CSS margin before quitting.",
    },
    {
      section: "Skills & Claims",
      verdict: hasGitOrOfficeSkills ? "Participation Trophy" : "Keyword Buffet",
      roast: hasGitOrOfficeSkills
        ? "Listing basic survival tools like Git, HTML, CSS, or VS Code alongside real engineering technologies is like a chef flexing that they know how to open a refrigerator."
        : "Listing 15 frameworks side by side only guarantees one thing: the moment someone asks how memory or indexing actually works, the call ends in awkward silence.",
    },
  ];

  const redFlags: string[] = [];
  if (matchedBuzzwords.length > 0) {
    redFlags.push(
      `Heavy reliance on empty filler (${matchedBuzzwords
        .slice(0, 3)
        .map((b) => `"${b.label}"`)
        .join(", ")}) instead of verifiable engineering decisions.`
    );
  }
  if (pctMatches.length > 0) {
    redFlags.push(
      `Suspiciously round metrics (${pctMatches.slice(0, 3).join(", ")}) that instantly invite an interviewer to ask "how did you benchmark that?"`
    );
  }
  if (matchedCliches.length > 0) {
    redFlags.push(
      `Weekend tutorial staples (${matchedCliches.map((c) => c.roastName).join(", ")}) dressed up like enterprise infrastructure.`
    );
  }
  if (hasGmail) {
    redFlags.push("Still flexing a Gmail address alongside enterprise buzzwords like it's 2014.");
  }
  if (redFlags.length < 3) {
    redFlags.push(
      "Reads more like an inventory list of buzzwords than proof that code you wrote ever survived real users.",
      "High risk of crumbling the moment the interview moves past 'tell me about your project' into actual failure modes."
    );
  }

  return {
    headline: `${name}'s Resume Has Main-Character Confidence and Intern-Level Receipts`,
    verdictBadge:
      matchedCliches.length > 0
        ? "Tutorial Clone Enthusiast"
        : matchedBuzzwords.length >= 3
        ? "Buzzword Bingo Champion"
        : "Delusional Confidence Core",
    survivalScore,
    cringeMeter,
    openingMonologue: `${personaOpener}\n\n${monologueSecondParagraph}`,
    sectionRoasts,
    lineByLineCrimeScene: lineCrimes,
    buzzwordGraveyard,
    redFlags: redFlags.slice(0, 5),
    finalPartingShot:
      "The ATS didn't reject this resume out of bias—it rejected it out of self-defense.",
    sourceLabel,
    persona,
    generatedAt: new Date().toISOString(),
  };
}

export function serializeProfileForRoast(profile: ProfileRecord): string {
  const lines: string[] = [];
  if (profile.fullName) lines.push(profile.fullName);
  const contacts = [
    profile.email,
    profile.phone,
    profile.linkedinUrl,
    profile.githubUrl,
    profile.portfolioUrl,
  ].filter(Boolean);
  if (contacts.length > 0) lines.push(contacts.join(" | "));
  lines.push(`Target Track: ${profile.role}`);

  if (profile.professionalSummary) {
    lines.push("\nPROFESSIONAL SUMMARY", profile.professionalSummary);
  }

  if (profile.education.length > 0) {
    lines.push("\nEDUCATION");
    for (const edu of profile.education) {
      lines.push(
        `${edu.degree || "Degree"} ${edu.major ? `in ${edu.major}` : ""} - ${edu.school || "School"} (${edu.startYear || "?"} - ${edu.endYear || "?"}) ${edu.gpa ? `GPA: ${edu.gpa}` : ""}`.trim()
      );
    }
  }

  if (profile.experience.length > 0) {
    lines.push("\nWORK EXPERIENCE");
    for (const exp of profile.experience) {
      lines.push(
        `${exp.role || "Role"} at ${exp.company || "Company"} (${exp.startYear || "?"} - ${exp.endYear || "?"}) ${[exp.city, exp.country].filter(Boolean).join(", ")}`.trim()
      );
      if (exp.description) lines.push(exp.description);
    }
  }

  if (profile.projects.length > 0) {
    lines.push("\nPROJECTS");
    for (const proj of profile.projects) {
      lines.push(
        `${proj.name || "Untitled Project"} (${proj.startYear || "?"} - ${proj.endYear || "?"}) ${proj.techStack.length ? `[${proj.techStack.join(", ")}]` : ""}`.trim()
      );
      if (proj.description) lines.push(proj.description);
    }
  }

  if (profile.skills.length > 0) {
    lines.push("\nSKILLS", profile.skills.join(", "));
  }

  if (profile.achievements.length > 0) {
    lines.push("\nACHIEVEMENTS", ...profile.achievements.map((a) => `- ${a}`));
  }

  return lines.join("\n").trim();
}

export async function roastResumeText(input: {
  text: string;
  sourceLabel?: string;
  persona?: RoastPersona;
}): Promise<ResumeRoastResult> {
  const persona: RoastPersona = input.persona ?? "SCORCHED_EARTH";
  const sourceLabel = input.sourceLabel?.trim() || "Uploaded Resume";
  const normalizedText = input.text.trim();

  if (!process.env.GEMINI_API_KEY?.trim()) {
    return buildHeuristicRoast(normalizedText, sourceLabel, persona);
  }

  const prompt = buildResumeRoastPrompt(normalizedText, persona, sourceLabel);

  for (const modelName of CANDIDATE_MODELS) {
    try {
      const model = getRoastModel(modelName);
      if (!model) break;

      const generatePromise = model.generateContent(prompt).then((res) => res.response.text());
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Roast generation timeout")), ROAST_TIMEOUT_MS)
      );

      const raw = await Promise.race([generatePromise, timeoutPromise]);
      if (!raw || !raw.trim()) continue;

      const parsed = JSON.parse(stripMarkdownFences(raw));
      const validated = ResumeRoastSchema.safeParse(parsed);
      if (validated.success) {
        const core: ResumeRoastCore = {
          ...validated.data,
          survivalScore: clampScore(validated.data.survivalScore),
          cringeMeter: clampScore(validated.data.cringeMeter),
        };
        return {
          ...core,
          sourceLabel,
          persona,
          generatedAt: new Date().toISOString(),
        };
      }
    } catch (err: any) {
      console.warn(`Resume roast with ${modelName} failed, trying fallback:`, err?.message || err);
    }
  }

  return buildHeuristicRoast(normalizedText, sourceLabel, persona);
}
