import { requestWithApiFallback } from "./api";
import type { ProfileRole } from "@/types/profile";
import type { ResumeRoast, RoastPersona } from "@/types/roast";

export async function roastUploadedPdf(
  file: File,
  persona: RoastPersona
): Promise<ResumeRoast> {
  const formData = new FormData();
  formData.append("resume", file);
  formData.append("persona", persona);

  const res = await requestWithApiFallback<{
    success: boolean;
    roast: ResumeRoast;
  }>("post", "/roast/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 60000,
  });

  if (!res?.success || !res?.roast) {
    throw new Error("Unexpected response from the resume roaster.");
  }

  return res.roast;
}

export async function roastSavedProfile(
  userId: string,
  role: ProfileRole,
  persona: RoastPersona
): Promise<ResumeRoast> {
  const res = await requestWithApiFallback<{
    success: boolean;
    roast: ResumeRoast;
  }>(
    "post",
    "/roast/profile",
    {
      userId,
      role,
      persona,
    },
    { timeout: 60000 }
  );

  if (!res?.success || !res?.roast) {
    throw new Error("Unexpected response while roasting saved profile.");
  }

  return res.roast;
}

export async function roastRawResumeText(
  resumeText: string,
  persona: RoastPersona,
  label = "Pasted Resume"
): Promise<ResumeRoast> {
  const res = await requestWithApiFallback<{
    success: boolean;
    roast: ResumeRoast;
  }>(
    "post",
    "/roast/text",
    {
      resumeText,
      persona,
      label,
    },
    { timeout: 60000 }
  );

  if (!res?.success || !res?.roast) {
    throw new Error("Unexpected response while roasting resume text.");
  }

  return res.roast;
}

export function formatRoastAsMarkdown(roast: ResumeRoast): string {
  const lines: string[] = [
    `# 🔥 Resume Roast: ${roast.sourceLabel}`,
    `**Verdict:** ${roast.verdictBadge}  `,
    `**ATS Survival Odds:** ${roast.survivalScore}/100  `,
    `**Cringe & Buzzword Index:** ${roast.cringeMeter}/100  `,
    "",
    `> ## ${roast.headline}`,
    "",
    "## Opening Monologue",
    roast.openingMonologue,
    "",
    "## Line-by-Line Crime Scene",
    ...roast.lineByLineCrimeScene.flatMap((item) => [
      `- **Crime:** ${item.crime}`,
      `  - **Quote:** "${item.quote}"`,
      `  - **Burn:** ${item.burn}`,
    ]),
    "",
    "## Buzzword-to-English Translator",
    ...roast.buzzwordGraveyard.map((b) => `- **${b.phrase}** → ${b.translation}`),
    "",
    "## Section Demolition",
    ...roast.sectionRoasts.flatMap((s) => [
      `### ${s.section} — *${s.verdict}*`,
      s.roast,
      "",
    ]),
    "## Recruiter Red Flags",
    ...roast.redFlags.map((flag) => `- ${flag}`),
    "",
    "## Final Parting Shot",
    `> ${roast.finalPartingShot}`,
  ];

  return lines.join("\n");
}
