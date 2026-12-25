import { GoogleGenerativeAI } from "@google/generative-ai";
import { buildResumeRoastPrompt } from "../prompts/roast.prompt";
import {
  extractResumeSignals,
  type ResumeSignals,
} from "./roast.signals";
import {
  ResumeRoastSchema,
  type ResumeRoastCore,
  type ResumeRoastResult,
  type RoastPersona,
} from "../types/roast.schema";
import type { ProfileRecord } from "./profile.service";

const CANDIDATE_MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"];
const ROAST_TIMEOUT_MS = 25_000;

const BANNED_OPENING_PATTERNS: RegExp[] = [
  /70%\s*linkedin adjectives/i,
  /get hired in 30 days/i,
  /main-character confidence/i,
  /hostage ransom note/i,
  /out of self-defense/i,
  /really submitted .* thinking hiring managers/i,
];

const BUZZWORD_TRANSLATIONS: Array<{ pattern: RegExp; label: string; translation: string }> = [
  {
    pattern: /\bpassionate\b/i,
    label: "Passionate",
    translation: "Has zero production scars yet, so enthusiasm is carrying the entire PDF.",
  },
  {
    pattern: /\bfast learner\b|\bquick learner\b/i,
    label: "Fast learner",
    translation: "Doesn't know half the stack listed below and plans to speed-watch tutorials on Sunday night.",
  },
  {
    pattern: /\bspearheaded\b/i,
    label: "Spearheaded",
    translation: "Opened the Jira ticket and talked on two standups while someone else debugged the race condition.",
  },
  {
    pattern: /\bleveraged\b/i,
    label: "Leveraged",
    translation: "Ran one package-manager install and wrote about it like an industrial invention.",
  },
  {
    pattern: /\bteam player\b/i,
    label: "Team player",
    translation: "Force-pushed to main on Friday evening and blamed Prettier.",
  },
  {
    pattern: /\bdetail[-\s]?oriented\b/i,
    label: "Detail-oriented",
    translation: "Tweaked font weights for two hours while leaving contradictions in the dates and bullets.",
  },
  {
    pattern: /\bresults[-\s]?driven\b|\bself[-\s]?starter\b/i,
    label: "Results-driven / Self-starter",
    translation: "Asked an LLM for corporate filler after realizing the actual achievements fit on a napkin.",
  },
  {
    pattern: /\bscalable\b|\bhigh[-\s]?performance\b/i,
    label: "Scalable / High-performance",
    translation: "Handled four simultaneous browser tabs on localhost before exhausting memory.",
  },
  {
    pattern: /\bai[-\s]?powered\b|\bllm\b|\bgen(?:erative)?\s*ai\b/i,
    label: "AI-powered",
    translation: "Wrapped a text box around a third-party completion endpoint and added sparkles.",
  },
  {
    pattern: /\bfull[-\s]?stack\b/i,
    label: "Full-Stack",
    translation: "Knows React state and a single CRUD handler, therefore claims mastery over the entire OSI model.",
  },
];

const CLICHE_PROJECTS: Array<{ pattern: RegExp; roastName: string; burn: string }> = [
  {
    pattern: /\bto[-\s]?do\b|\btask manager\b/i,
    roastName: "To-Do / Task App",
    burn: "Reinventing sticky notes in JavaScript for the forty-millionth time on GitHub.",
  },
  {
    pattern: /\bweather\b/i,
    roastName: "Weather App",
    burn: "Fetching humidity from a free API and rendering a sun SVG as portfolio proof.",
  },
  {
    pattern: /\bnetflix\b|\bspotify\b|\binstagram\b|\bairbnb\b|\buber\b.*\bclone\b|\bclone\b/i,
    roastName: "Big-Tech Clone",
    burn: "Calling mock JSON cards and a CSS carousel a streaming giant clone is borderline identity theft.",
  },
  {
    pattern: /\be[-\s]?commerce\b|\bshopping cart\b/i,
    roastName: "E-Commerce Store",
    burn: "Four stock sneaker photos, Stripe sandbox mode, and zero concurrency handling.",
  },
  {
    pattern: /\bchatbot\b|\bchat[-\s]?bot\b|\bpdf\s*qa\b|\brag\b/i,
    roastName: "AI Chatbot / PDF Wrapper",
    burn: "A weekend prompt wrapper dressed up like original systems research.",
  },
  {
    pattern: /\bportfolio\b/i,
    roastName: "Personal Portfolio Website",
    burn: "Listing your own resume website as a headline engineering project is printing a selfie onto your ID badge.",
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

function containsBannedCliche(text: string): boolean {
  return BANNED_OPENING_PATTERNS.some((re) => re.test(text));
}

function formatListSnippet(items: string[], max = 3): string {
  const slice = items.slice(0, max).filter(Boolean);
  if (slice.length === 0) return "";
  if (slice.length === 1) return slice[0]!;
  if (slice.length === 2) return `${slice[0]} and ${slice[1]}`;
  return `${slice.slice(0, -1).join(", ")}, and ${slice[slice.length - 1]}`;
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
        crime: "Unverifiable Telemetry",
        burn: `Claiming "${pctMatch[0]}" without naming the baseline, traffic volume, or profiler reads less like engineering measurement and more like picking a number out of thin air.`,
      });
      continue;
    }

    if (/^(worked on|helped|assisted|responsible for|participated in|involved in)\b/i.test(line)) {
      crimes.push({
        quote: line,
        crime: "Spectator Verb Usage",
        burn: `Opening with "${line.split(" ").slice(0, 3).join(" ")}" leaves the reader genuinely unsure whether you owned the code or merely watched someone else merge it.`,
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
        crime: "Zero-Information Fluff",
        burn: "Not a single noun or verb here survives technical follow-up—it's pure adjective upholstery.",
      });
    }
  }

  if (crimes.length === 0) {
    for (const line of rawLines.slice(0, 3)) {
      crimes.push({
        quote: line,
        crime: "Weaponized Vagueness",
        burn: "Carefully phrased so nobody can verify scope, scale, or what actually broke when you ran it.",
      });
    }
  }

  if (crimes.length === 0) {
    crimes.push({
      quote: text.slice(0, 110).trim() || "Near-empty document",
      crime: "Missing Receipts",
      burn: "There is almost nothing concrete here to interrogate—just empty margin space hoping nobody scrolls.",
    });
  }

  return crimes;
}

function buildDynamicOpeningBurn(
  signals: ResumeSignals,
  persona: RoastPersona
): { headline: string; verdictBadge: string; openingMonologue: string; finalPartingShot: string } {
  const who = signals.candidateName || "This candidate";
  const projSample = formatListSnippet(signals.projectNames, 2);
  const roleSample = formatListSnippet(signals.rolesAndCompanies, 2);
  const skillSample = formatListSnippet(signals.skills, 5);
  const metricSample = formatListSnippet(signals.metrics, 2);
  const schoolSample = formatListSnippet(signals.schools, 1);
  const gpaSample = formatListSnippet(signals.gpas, 1);
  const buzzSample = formatListSnippet(signals.buzzwords.map((b) => `"${b}"`), 3);
  const leadBullet = signals.suspiciousLines[0] || signals.weakBullets[0] || "";
  const variant = signals.fingerprintHash % 3;

  const personaLens =
    persona === "STAFF_ENGINEER"
      ? "As any tired Staff Engineer reading this PR-style disaster can tell"
      : persona === "TIRED_RECRUITER"
      ? "Six seconds into a recruiter's triage pass"
      : "Under even a casual magnifying glass";

  switch (signals.dominantFlaw) {
    case "INFLATED_METRICS": {
      const targetAnchor = roleSample || projSample || "this bullet section";
      const headlines = [
        `${who} Claimed ${metricSample || "Imaginary Percentages"} at ${roleSample || projSample || signals.sourceLabel} Without Showing a Single Graph`,
        `Did Anyone at ${roleSample || "That Company"} Audit the ${metricSample || "Math"} in ${signals.sourceLabel}?`,
        `${metricSample || "Wild Telemetry"} and ${projSample || skillSample || "Pure Confidence"}: Inside ${who}'s Resume`,
      ];
      const openers = [
        `Putting ${metricSample} directly beside ${targetAnchor} raises one awkward question: what was the starting benchmark—an unplugged Raspberry Pi? ${
          leadBullet
            ? `"${leadBullet}" drops massive numbers with zero traffic volume, sample size, or latency baseline.`
            : ""
        }`.trim(),
        `${leadBullet ? `Let's pause at "${leadBullet}."` : `Look closely at ${metricSample} inside ${targetAnchor}.`} Whenever a resume throws out ${metricSample} without explaining test conditions, engineers immediately hear "I divided by a tiny number once on Tuesday."`,
        `${personaLens}, ${metricSample} inside ${targetAnchor} has the energy of a magician shouting "look over there!" before anyone inspects ${projSample || skillSample || "the underlying architecture"}.`,
      ];
      const p2 = `${personaLens}, stacking ${metricSample} next to ${
        projSample ? `${projSample}` : `${signals.skills.length} tools (${skillSample || "assorted frameworks"})`
      }${schoolSample ? ` and ${schoolSample}${gpaSample ? ` (${gpaSample})` : ""}` : ""}${
        buzzSample ? ` wrapped in ${buzzSample}` : ""
      } makes the whole page look like telemetry fan fiction.`;
      return {
        headline: headlines[variant]!,
        verdictBadge: "Telemetry Hallucinator",
        openingMonologue: `${openers[variant]}\n\n${p2}`,
        finalPartingShot: `If an interviewer asks how ${metricSample || "those numbers"} in ${signals.sourceLabel} were profiled, don't reach for the calculator.`,
      };
    }

    case "TUTORIAL_PROJECTS": {
      const headlines = [
        `${projSample || "Starter Repos"} Carrying ${who}'s Entire Engineering Identity`,
        `From ${projSample || "Weekend Clones"} to Bold Claims: Dissecting ${signals.sourceLabel}`,
        `${who} Really Put ${projSample || "Tutorial Projects"} Above ${skillSample || "Serious Stacks"}`,
      ];
      const openers = [
        `${personaLens}, finding ${projSample || "starter builds"} in the Projects section feels like visiting an automotive museum and discovering a box of Lego sets on the main pedestal.${
          roleSample ? ` Having ${roleSample} nearby doesn't wash off the tutorial smell.` : ""
        }`,
        `There is a special kind of bravery in applying with ${projSample || "beginner clone builds"} while boasting ${
          skillSample || `${signals.skills.length || "several"} stack tools`
        } right underneath.${
          leadBullet ? ` Meanwhile, "${leadBullet}" reads like homework turned in 4 minutes before midnight.` : ""
        }`,
        `${who} treated ${signals.sourceLabel} like a showcase for ${
          projSample || "well-worn tutorial prompts"
        }${schoolSample ? ` straight out of ${schoolSample}${gpaSample ? ` (${gpaSample})` : ""}` : ""}, assuming nobody reviewing candidates has ever searched GitHub before.`,
      ];
      const p2 = `${
        roleSample ? `Even factoring in ${roleSample}, t` : "T"
      }he gap between claiming ${skillSample || `${signals.wordCount} words of ambition`} and showcasing ${
        projSample || "cookie-cutter demos"
      }${buzzSample ? ` padded with ${buzzSample}` : ""} is wide enough to park a deployment truck inside.`;
      return {
        headline: headlines[variant]!,
        verdictBadge: "Demo-Day Speedrunner",
        openingMonologue: `${openers[variant]}\n\n${p2}`,
        finalPartingShot: `${projSample || "Those projects"} will fold the second someone asks what broke when more than two users clicked at once.`,
      };
    }

    case "SKILL_HOARDING": {
      const headlines = [
        `${who} Claimed ${signals.skills.length} Technologies—Where Were They in the Projects?`,
        `${signals.skills.length} Skills Deep and Still Hiding Behind ${projSample || roleSample || "Thin Bullets"}`,
        `${skillsPhrase(signals.skills)}: An Acronym Inventory Masquerading as Experience`,
      ];
      const openers = [
        `The Skills list in ${signals.sourceLabel} proudly announces ${signals.skills.length} tools—${skillSample}—yet ${
          projSample ? `the Projects section barely clears ${projSample}` : roleSample ? `experience stops at ${roleSample}` : "actual implementation bullets go mysteriously quiet"
        }.`,
        `${personaLens}, seeing ${signals.skills.length} technologies jammed onto a page next to ${
          projSample || roleSample || "minimal shipped evidence"
        } feels like reading a restaurant menu with 90 cuisines served out of one microwave.`,
        `Anyone claiming ${skillSample}${schoolSample ? ` out of ${schoolSample}` : ""} while ${
          signals.formattingQuirks[0] || `shipping only ${projSample || "brief bullet points"}`
        } is clearly betting the hiring team will count keywords instead of reading lines.`,
      ];
      const p2 = `${
        signals.formattingQuirks.length > 0 ? `Also hard to unsee: ${signals.formattingQuirks[0]}. ` : ""
      }${buzzSample ? `Throwing ${buzzSample} into the mix only underscores how hard the buzzwords are working to disguise shallow usage.` : "Pick any three items off that skills row and watch how fast the conversation stalls."}`;
      return {
        headline: headlines[variant]!,
        verdictBadge: "Acronym Collector",
        openingMonologue: `${openers[variant]}\n\n${p2}`,
        finalPartingShot: `Two targeted follow-ups on ${skillSample || "those listed frameworks"} would turn this screen share into performance art.`,
      };
    }

    case "TITLE_INFLATION": {
      const headlines = [
        `${roleSample || "Heavyweight Titles"} Sitting Above Featherweight Bullets in ${signals.sourceLabel}`,
        `Why Does ${who}'s Title Sound Twice as Big as the Infrastructure?`,
        `Executive Branding Meets ${signals.wordCount}-Word Student Proof`,
      ];
      const openers = [
        `Reading ${roleSample || "those executive-grade titles"} in ${signals.sourceLabel} builds huge expectations—right up until you collide with ${
          leadBullet ? `"${leadBullet}"` : projSample || "small-scale deliverables"
        }.`,
        `${personaLens}, pinning ${roleSample || "senior-sounding roles"} at the top while offering ${
          projSample ? `${projSample} as supporting proof` : "razor-thin technical specifics"
        } is like putting a Ferrari badge on an electric scooter.`,
        `Somehow ${who} combined ${roleSample || "grand leadership branding"}${
          schoolSample ? ` around ${schoolSample}${gpaSample ? ` (${gpaSample})` : ""}` : ""
        } with bullets that sound suspiciously allergic to actual architectural details.`,
      ];
      const p2 = `${skillSample ? `Even pulling in ${skillSample}` : "Even stretching every line"}${
        buzzSample ? ` plus ${buzzSample}` : ""
      } doesn't shrink the comedy gap between the job title font and the engineering scope described beneath it.`;
      return {
        headline: headlines[variant]!,
        verdictBadge: "Title Inflation Suspect",
        openingMonologue: `${openers[variant]}\n\n${p2}`,
        finalPartingShot: `Shrink the job title until it fits the actual systems behind it—right now the ego is larger than the database.`,
      };
    }

    case "BARREN_SUBSTANCE": {
      const headlines = [
        `${signals.sourceLabel}: ${signals.wordCount} Words of Pure Guesswork for Whoever Has to Screen It`,
        `${who} Submitted a ${signals.wordCount}-Word Resume Shaped Like an Unfinished Sticky Note`,
        `Where Is the Rest of ${who}'s Resume?`,
      ];
      const openers = [
        `At ${signals.wordCount} words across ${signals.lineCount} lines, ${signals.sourceLabel} looks less like a career summary and more like a file exported halfway through writing the second section.`,
        `${personaLens}, trying to evaluate ${who} from ${
          [roleSample, projSample, skillSample, schoolSample].filter(Boolean).join(" plus ") ||
          `${signals.wordCount} lonely words`
        } feels like reviewing a movie based solely on the end credits.`,
        `${who} left hiring teams with ${signals.wordCount} total words—most of them taken up by ${
          signals.email || schoolSample || "header text"
        }—while forgetting the small detail of proving anything was built.`,
      ];
      const p2 = `Whatever fragments survived here (${
        [roleSample, projSample, skillSample].filter(Boolean).join(", ") || "thin scraps of text"
      }) force the reader to play detective just to figure out whether this is a finished engineer or an abandoned Notion draft.`;
      return {
        headline: headlines[variant]!,
        verdictBadge: "Minimalist Ghost File",
        openingMonologue: `${openers[variant]}\n\n${p2}`,
        finalPartingShot: `Calling ${signals.wordCount} words "concise" is generous when there's almost nothing inside to trim.`,
      };
    }

    case "WALL_OF_TEXT": {
      const headlines = [
        `${signals.wordCount} Words in ${signals.sourceLabel} and Somehow Still Dodging Hard Engineering Proof`,
        `A ${signals.wordCount}-Word Endurance Test Disguised as ${who}'s Resume`,
        `${who} Copy-Pasted Every Thought Since Freshman Year Into ${signals.sourceLabel}`,
      ];
      const openers = [
        `Cracking open ${signals.sourceLabel} drops ${signals.wordCount} uninterrupted words onto the screen across ${
          roleSample || projSample || "wall-to-wall sections"
        } like an engineering wiki exported without a table of contents.`,
        `${personaLens}, wading through ${signals.wordCount} words of ${
          buzzSample ? `${buzzSample} and ` : ""
        }${skillSample || "dense bullet prose"} feels less like hiring and more like auditing tax compliance.`,
        `${who} clearly equated word count with seniority—packing ${signals.wordCount} words around ${
          projSample || roleSample || "crowded descriptions"
        } so nobody notices how few verifiable system bottlenecks are actually solved.`,
      ];
      const p2 = `With ${skillsPhrase(signals.skills)} fighting for oxygen alongside ${
        leadBullet ? `"${leadBullet}"` : "repetitive verbs"
      }, most readers tap out well before reaching page two.`;
      return {
        headline: headlines[variant]!,
        verdictBadge: "Verbose Overload",
        openingMonologue: `${openers[variant]}\n\n${p2}`,
        finalPartingShot: `Deleting half of those ${signals.wordCount} words wouldn't lose a single measurable engineering insight.`,
      };
    }

    case "PASSIVE_EXPERIENCE":
    default: {
      const anchorQuote = signals.weakBullets[0] || leadBullet;
      const headlines = [
        `${anchorQuote ? `"${anchorQuote.slice(0, 56)}${anchorQuote.length > 56 ? "..." : ""}"` : `${who}'s Experience`}: Spectator-Mode Engineering`,
        `${who} Described ${roleSample || projSample || signals.sourceLabel} Like Someone Standing Near the Whiteboard`,
        `Passive Verbs, Zero Ownership: Reading ${signals.sourceLabel}`,
      ];
      const openers = [
        `${
          anchorQuote
            ? `"${anchorQuote}" wins the gold medal for dodging technical accountability while technically appearing in a Work Experience section.`
            : `Reading ${roleSample || projSample || signals.sourceLabel}, every single line carefully avoids claiming direct engineering ownership.`
        }`,
        `${personaLens}, phrasing ${roleSample || "experience"} as ${
          anchorQuote ? `"${anchorQuote}"` : "a string of bystander verbs"
        } makes it sound like you stood politely in the same room while actual commits happened around you.`,
        `Between ${
          [roleSample, projSample, schoolSample ? `${schoolSample}${gpaSample ? ` (${gpaSample})` : ""}` : ""]
            .filter(Boolean)
            .join(", ") || signals.sourceLabel
        } and lines like ${anchorQuote ? `"${anchorQuote}"` : "vague bullet points"}, ${who}'s resume reads like an alibi rather than a build log.`,
      ];
      const p2 = `Layering ${skillSample || "broad stack keywords"}${
        buzzSample ? ` and ${buzzSample}` : ""
      } over passive phrasing leaves interviewers wondering which bugs you fixed versus which Jira boards you merely watched.`;
      return {
        headline: headlines[variant]!,
        verdictBadge: "Passive Voice Survivor",
        openingMonologue: `${openers[variant]}\n\n${p2}`,
        finalPartingShot: `When every bullet reads like you merely hovered nearby, interviewers naturally ask who actually wrote the code.`,
      };
    }
  }
}

function skillsPhrase(skills: string[]): string {
  if (skills.length <= 4) return skills.join(", ");
  return `${skills.slice(0, 4).join(", ")} (+${skills.length - 4} more)`;
}

export function buildHeuristicRoast(
  text: string,
  sourceLabel = "Uploaded Resume",
  persona: RoastPersona = "SCORCHED_EARTH"
): ResumeRoastResult {
  const signals = extractResumeSignals(text, sourceLabel);
  const matchedBuzzwords = BUZZWORD_TRANSLATIONS.filter((b) => b.pattern.test(text));
  const matchedCliches = CLICHE_PROJECTS.filter((c) => c.pattern.test(text));
  const pctMatches = signals.metrics.filter((m) => m.endsWith("%"));
  const hasGmail = Boolean(signals.email && /@gmail\.com\b/i.test(signals.email));
  const hasBasicTools = /\b(ms word|microsoft word|powerpoint|vs code|git|html|css|canva)\b/i.test(text);
  const lineCrimes = pickSuspectLines(text);

  const cringeMeter = clampScore(
    44 +
      matchedBuzzwords.length * 8 +
      matchedCliches.length * 9 +
      Math.min(pctMatches.length, 4) * 5 +
      (hasBasicTools ? 7 : 0) +
      (signals.skills.length >= 16 ? 6 : 0)
  );
  const survivalScore = clampScore(Math.max(7, 48 - Math.round(cringeMeter * 0.36)));

  const opening = buildDynamicOpeningBurn(signals, persona);

  const buzzwordGraveyard =
    matchedBuzzwords.length > 0
      ? matchedBuzzwords.slice(0, 6).map((b) => ({
          phrase: b.label,
          translation: b.translation,
        }))
      : [
          {
            phrase: hasBasicTools
              ? "Basic Editor / Markup Flex"
              : signals.skills.slice(0, 3).join(" / ") || "Keyword Salad",
            translation:
              "Using introductory tooling or raw skill names to occupy whitespace where shipped impact should live.",
          },
          {
            phrase: signals.wordCount < 160 ? "Concise Empty Space" : "Wall of Acronym Soup",
            translation:
              signals.wordCount < 160
                ? "Stopped typing mid-section because even the author couldn't stretch this further."
                : "Pasted every stack name ever googled hoping an automated filter misses the lack of depth.",
          },
          {
            phrase: signals.weakBullets[0]?.split(" ").slice(0, 3).join(" ") || "Worked On Features",
            translation: "Attended meetings and touched a minor ticket near the real problem.",
          },
        ];

  const sectionRoasts = [
    {
      section: "Overall Substance & Signal",
      verdict: cringeMeter >= 75 ? "High Fluff Warning" : "Thin Technical Proof",
      roast: `${signals.wordCount} words across ${signals.lineCount} lines${
        pctMatches.length > 0
          ? `, leaning hard on unverified percentages (${pctMatches.slice(0, 3).join(", ")}) with zero baseline explanation.`
          : ", with more vague claims than concrete engineering trade-offs."
      }`,
    },
    {
      section: "Projects & Work History",
      verdict: matchedCliches.length > 0 ? "Tutorial Territory" : "Suspiciously Safe",
      roast:
        matchedCliches.length > 0
          ? matchedCliches
              .slice(0, 2)
              .map((c) => `${c.roastName}: ${c.burn}`)
              .join(" ")
          : signals.rolesAndCompanies.length > 0
          ? `Entries like ${formatListSnippet(signals.rolesAndCompanies, 2)} sound scrubbed to hide whether you owned architecture or minor bug fixes.`
          : "Almost zero battle-tested engineering context—interviewer follow-ups will shred the surface layer immediately.",
    },
    {
      section: "Skills & Credibility",
      verdict: hasBasicTools ? "Beginner Padding" : "Claimed Stack Roulette",
      roast: hasBasicTools
        ? "Grouping everyday basics like Git, HTML, CSS, or VS Code next to serious engineering tools is like bragging on a pilot license that you know how seatbelts buckle."
        : `Listing ${signals.skills.length || "dozens of"} skills (${formatListSnippet(signals.skills, 5) || "mixed tools"}) invites an interviewer to pick the hardest one and expose surface-level familiarity in two questions.`,
    },
  ];

  const redFlags: string[] = [];
  if (matchedBuzzwords.length > 0) {
    redFlags.push(
      `Over-indexed on empty self-praise (${matchedBuzzwords
        .slice(0, 3)
        .map((b) => `"${b.label}"`)
        .join(", ")}) where technical decisions belong.`
    );
  }
  if (pctMatches.length > 0) {
    redFlags.push(
      `Unbacked numbers (${pctMatches.slice(0, 3).join(", ")}) guaranteed to trigger skeptical "how did you benchmark that?" cross-examination.`
    );
  }
  if (matchedCliches.length > 0) {
    redFlags.push(
      `Heavily tutorial-coded project lineup (${matchedCliches.map((c) => c.roastName).join(", ")}) that blends into thousands of identical student repos.`
    );
  }
  for (const quirk of signals.formattingQuirks.slice(0, 2)) {
    redFlags.push(`Credibility drag: ${quirk}.`);
  }
  if (hasGmail && signals.email && redFlags.length < 4) {
    redFlags.push(`Personal ${signals.email} handle paired with grandiose enterprise phrasing.`);
  }
  if (redFlags.length < 3) {
    redFlags.push(
      "Bullet points emphasize participation rather than difficult failures solved in production.",
      "High probability of stumbling once interviews pivot from project summaries to system constraints."
    );
  }

  return {
    headline: opening.headline,
    verdictBadge: opening.verdictBadge,
    survivalScore,
    cringeMeter,
    openingMonologue: opening.openingMonologue,
    sectionRoasts,
    lineByLineCrimeScene: lineCrimes,
    buzzwordGraveyard,
    redFlags: redFlags.slice(0, 5),
    finalPartingShot: opening.finalPartingShot,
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
  const signals = extractResumeSignals(normalizedText, sourceLabel);

  if (!process.env.GEMINI_API_KEY?.trim()) {
    return buildHeuristicRoast(normalizedText, sourceLabel, persona);
  }

  const prompt = buildResumeRoastPrompt(normalizedText, persona, sourceLabel, signals);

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
        if (containsBannedCliche(`${validated.data.headline} ${validated.data.openingMonologue}`)) {
          console.warn(`Roast model ${modelName} emitted banned cliché opener, retrying next model.`);
          continue;
        }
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
