import crypto from "crypto";
import type { Server } from "http";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { createApp } from "../app";
import { setTestJwksOverride } from "../middleware/auth";
import { buildResumeRoastPrompt } from "../prompts/roast.prompt";
import { extractResumeSignals } from "../services/roast.signals";
import {
  buildHeuristicRoast,
  roastResumeText,
  serializeProfileForRoast,
} from "../services/roast.service";

function toBase64Url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function signTestJwt(payload: Record<string, unknown>, privateKey: crypto.KeyObject): string {
  const header = toBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "roast-kid-1" }));
  const body = toBase64Url(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;
  const sig = crypto.sign("RSA-SHA256", Buffer.from(signingInput), privateKey);
  return `${signingInput}.${toBase64Url(sig)}`;
}

describe("Resume Roast Service & API", () => {
  const sampleClicheResume = `
Brad Buzzword
brad@gmail.com | github.com/bradbuzz
SUMMARY
Passionate fast learner and team player who spearheaded synergistic solutions.
EXPERIENCE
Worked on backend endpoints and improved latency by 450% at Stealth Startup.
Helped migrate React buttons and leveraged AI-powered scalable microservices.
PROJECTS
Netflix Clone - Built a Netflix clone and Weather App using HTML, CSS, Git, and VS Code.
AI Chatbot To-Do App - Leveraged OpenAI for a revolutionary task manager.
SKILLS
HTML, CSS, Git, VS Code, MS Word, React, Node.js, Python
`;

  it("builds a prompt explicitly forbidding polite coaching and banned cliché openers", () => {
    const signals = extractResumeSignals(sampleClicheResume, "Brad.pdf");
    const prompt = buildResumeRoastPrompt(sampleClicheResume, "STAFF_ENGINEER", "Brad.pdf", signals);
    expect(prompt).toContain("BRUTAL, SAVAGE, UNAPOLOGETIC");
    expect(prompt).toContain("OPENING BURN CONSTITUTION");
    expect(prompt).toContain("70% LinkedIn adjectives");
    expect(prompt).toContain("CANDIDATE FINGERPRINT");
    expect(prompt).toContain("STAFF ENGINEER");
    expect(prompt).toContain("Brad.pdf");
  });

  it("calls out buzzwords, inflated percentages, and tutorial projects in heuristic roast", () => {
    const roast = buildHeuristicRoast(sampleClicheResume, "Brad_Resume.pdf", "SCORCHED_EARTH");

    expect(roast.sourceLabel).toBe("Brad_Resume.pdf");
    expect(roast.persona).toBe("SCORCHED_EARTH");
    expect(roast.survivalScore).toBeGreaterThanOrEqual(0);
    expect(roast.survivalScore).toBeLessThanOrEqual(100);
    expect(roast.cringeMeter).toBeGreaterThanOrEqual(50);
    expect(roast.cringeMeter).toBeLessThanOrEqual(100);
    expect(roast.sectionRoasts.length).toBeGreaterThanOrEqual(3);
    expect(roast.lineByLineCrimeScene.length).toBeGreaterThanOrEqual(3);
    expect(roast.buzzwordGraveyard.some((b) => /passionate|fast learner|ai-powered/i.test(b.phrase))).toBe(
      true
    );
    expect(roast.lineByLineCrimeScene.some((c) => c.quote.includes("450%"))).toBe(true);
    expect(roast.finalPartingShot.length).toBeGreaterThan(10);
  });

  it("serializes a saved ProfileRecord cleanly for roasting", () => {
    const text = serializeProfileForRoast({
      userId: "user_1",
      role: "ML",
      fullName: "Neha Verma",
      email: "neha@example.com",
      phone: "9999999999",
      linkedinUrl: "https://linkedin.com/in/neha",
      githubUrl: "https://github.com/neha",
      portfolioUrl: "",
      professionalSummary: "Passionate ML enthusiast building AI-powered chatbots.",
      resumeFileName: "neha_ml.pdf",
      education: [
        {
          school: "NIT Surathkal",
          degree: "B.Tech",
          major: "CS",
          startYear: "2020",
          endYear: "2024",
          gpa: "8.4",
        },
      ],
      experience: [
        {
          company: "Tiny AI Labs",
          role: "ML Intern",
          startYear: "2023",
          endYear: "2024",
          city: "Pune",
          country: "India",
          description: "Worked on RAG pipeline accuracy by 200%",
        },
      ],
      projects: [
        {
          name: "Weather Chatbot",
          startYear: "2023",
          endYear: "2023",
          description: "Built an AI chatbot",
          techStack: ["Python", "FastAPI"],
        },
      ],
      skills: ["Python", "PyTorch", "Git"],
      achievements: ["Hackathon participant"],
    });

    expect(text).toContain("Neha Verma");
    expect(text).toContain("Target Track: ML");
    expect(text).toContain("Worked on RAG pipeline accuracy by 200%");
    expect(text).toContain("Weather Chatbot");
  });

  it("generates distinct, resume-grounded openings across different candidates with zero canned clichés", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "";
    try {
      const mlResume = `
Ananya Sharma
ananya.ml@gmail.com | github.com/ananyaml
EDUCATION
NIT Surathkal - B.Tech Computer Science (2021 - 2025) CGPA: 7.4
EXPERIENCE
Data Analyst Intern at FinEdge Analytics
Assisted team with dashboards and reports for credit scoring workflows.
PROJECTS
RAG Financial Assistant - Built a chatbot using OpenAI API and Pinecone
Weather Dashboard - Simple forecasting widget
SKILLS
Python, PyTorch, TensorFlow, Pandas, NumPy, Scikit-Learn, LangChain, Docker, FastAPI, PostgreSQL, MongoDB, Redis, Git, VS Code, Excel, Canva
`;

      const sdeRoast = await roastResumeText({
        text: sampleClicheResume,
        sourceLabel: "Brad_SDE.pdf",
        persona: "TIRED_RECRUITER",
      });

      const mlRoast = await roastResumeText({
        text: mlResume,
        sourceLabel: "Ananya_ML.pdf",
        persona: "SCORCHED_EARTH",
      });

      const bannedPhrases = [
        "70% linkedin adjectives",
        "get hired in 30 days",
        "main-character confidence",
        "hostage ransom note",
        "out of self-defense",
        "really submitted",
      ];

      for (const roast of [sdeRoast, mlRoast]) {
        const combined = `${roast.headline} ${roast.openingMonologue} ${roast.finalPartingShot}`.toLowerCase();
        for (const banned of bannedPhrases) {
          expect(combined).not.toContain(banned);
        }
      }

      expect(sdeRoast.headline).not.toBe(mlRoast.headline);
      expect(sdeRoast.openingMonologue).not.toBe(mlRoast.openingMonologue);
      expect(sdeRoast.openingMonologue).toContain("450%");
      expect(mlRoast.openingMonologue).toMatch(/RAG Financial Assistant|Weather Dashboard|Python|FinEdge/i);
    } finally {
      process.env.GEMINI_API_KEY = prevKey;
    }
  });

  describe("HTTP /api/v1/roast endpoints", () => {
    let server: Server;
    let baseUrl: string;
    let privateKey: crypto.KeyObject;
    const prevAuthRequired = process.env.AUTH_REQUIRED;
    const prevDisableRateLimit = process.env.DISABLE_RATE_LIMIT;
    const prevGeminiKey = process.env.GEMINI_API_KEY;

    beforeAll(async () => {
      process.env.NODE_ENV = "test";
      process.env.AUTH_REQUIRED = "true";
      process.env.DISABLE_RATE_LIMIT = "true";
      process.env.GEMINI_API_KEY = "";

      const keyPair = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
      privateKey = keyPair.privateKey;
      const jwk = keyPair.publicKey.export({ format: "jwk" }) as Record<string, string>;
      setTestJwksOverride([{ ...jwk, kty: "RSA", kid: "roast-kid-1", alg: "RS256", use: "sig" }]);

      const app = createApp();
      await new Promise<void>((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
          const addr = server.address();
          if (addr && typeof addr !== "string") {
            baseUrl = `http://127.0.0.1:${addr.port}`;
          }
          resolve();
        });
      });
    });

    afterAll(async () => {
      setTestJwksOverride(null);
      process.env.AUTH_REQUIRED = prevAuthRequired;
      process.env.DISABLE_RATE_LIMIT = prevDisableRateLimit;
      process.env.GEMINI_API_KEY = prevGeminiKey;
      if (server) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    it("enforces authentication (401) and ownership checks (403)", async () => {
      const unauth = await fetch(`${baseUrl}/api/v1/roast/text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText: sampleClicheResume }),
      });
      expect(unauth.status).toBe(401);

      const now = Math.floor(Date.now() / 1000);
      const aliceToken = signTestJwt({ sub: "user_alice", exp: now + 300 }, privateKey);

      const crossUser = await fetch(`${baseUrl}/api/v1/roast/profile`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${aliceToken}`,
        },
        body: JSON.stringify({ userId: "user_bob", role: "SDE", persona: "SCORCHED_EARTH" }),
      });
      expect(crossUser.status).toBe(403);
    });

    it("validates short text and missing PDF uploads with 400", async () => {
      const now = Math.floor(Date.now() / 1000);
      const token = signTestJwt({ sub: "user_alice", exp: now + 300 }, privateKey);

      const shortRes = await fetch(`${baseUrl}/api/v1/roast/text`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ resumeText: "too short" }),
      });
      expect(shortRes.status).toBe(400);

      const missingFileForm = new FormData();
      const uploadRes = await fetch(`${baseUrl}/api/v1/roast/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: missingFileForm,
      });
      expect(uploadRes.status).toBe(400);
    });

    it("returns a complete savage roast for valid resume text and uploaded PDF stream", async () => {
      const now = Math.floor(Date.now() / 1000);
      const token = signTestJwt({ sub: "user_alice", exp: now + 300 }, privateKey);

      const textRes = await fetch(`${baseUrl}/api/v1/roast/text`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          resumeText: sampleClicheResume,
          persona: "STAFF_ENGINEER",
          label: "Pasted Brad Resume",
        }),
      });
      expect(textRes.status).toBe(200);
      const textJson = (await textRes.json()) as any;
      expect(textJson.success).toBe(true);
      expect(textJson.roast.persona).toBe("STAFF_ENGINEER");
      expect(textJson.roast.sourceLabel).toBe("Pasted Brad Resume");
      expect(Array.isArray(textJson.roast.lineByLineCrimeScene)).toBe(true);

      // Synthetic PDF containing extractable BT...ET text stream
      const syntheticPdf = Buffer.from(
        `%PDF-1.4
1 0 obj << /Type /Catalog >> endobj
2 0 obj << /Length 160 >> stream
BT
(Brad Buzzword Passionate fast learner built Netflix Clone and Todo App improved latency by 300% using HTML CSS Git) Tj
ET
endstream
endobj
%%EOF`,
        "latin1"
      );

      const form = new FormData();
      form.append("persona", "SCORCHED_EARTH");
      form.append("resume", new Blob([syntheticPdf], { type: "application/pdf" }), "brad.pdf");

      const pdfRes = await fetch(`${baseUrl}/api/v1/roast/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      expect(pdfRes.status).toBe(200);
      const pdfJson = (await pdfRes.json()) as any;
      expect(pdfJson.success).toBe(true);
      expect(pdfJson.roast.sourceLabel).toBe("brad.pdf");
      expect(pdfJson.roast.buzzwordGraveyard.length).toBeGreaterThanOrEqual(1);
    });
  });
});
