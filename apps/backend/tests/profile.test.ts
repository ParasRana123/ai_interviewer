import { describe, it, expect } from "bun:test";
import { normalizeParsedResume, parseResume } from "../services/llm.service";
import { formatProfileRecord } from "../services/profile.service";
import { CreateInterviewFromProfileSchema, ProfilePayloadSchema } from "../types/resume.schema";

describe("Profile Resume Extraction & Validation", () => {
  it("should normalize education, experience, and project fields from parsed resume data", () => {
    const fallback = {
      name: "Candidate",
      email: null,
      phone: null,
      linkedin: null,
      github: null,
      portfolio: null,
      professionalSummary: null,
      education: [],
      experience: [],
      projects: [],
      achievements: [],
      skills: ["TypeScript"],
      codingProfiles: {
        leetcode: null,
        codeforces: null,
        codechef: null,
        hackerrank: null,
      },
    };

    const raw = {
      name: "Aarav Sharma",
      email: "aarav@example.com",
      phone: "+91 9876543210",
      linkedin: "linkedin.com/in/aarav-sharma",
      professionalSummary: "Full-stack engineer focused on distributed systems and AI tooling.",
      education: [
        {
          institution: "IIT Delhi",
          degree: "B.Tech",
          major: "Computer Science",
          duration: "2020 - 2024",
          cgpa: "9.1",
        },
      ],
      experience: [
        {
          company: "Acme Corp",
          role: "Software Engineer",
          duration: "2024 - Present",
          location: "Bengaluru, India",
          description: ["Built low-latency APIs", "Reduced p99 latency by 40%"],
        },
      ],
      projects: [
        {
          title: "AI Code Reviewer",
          duration: "2023 - 2024",
          highlights: ["Automated PR reviews using LLMs"],
          techStack: ["TypeScript", "Bun", "React"],
        },
      ],
      skills: ["TypeScript", "React", "PostgreSQL"],
      achievements: ["ICPC Regionalist"],
    };

    const normalized = normalizeParsedResume(raw, fallback);
    expect(normalized.name).toBe("Aarav Sharma");
    expect(normalized.linkedin).toBe("https://linkedin.com/in/aarav-sharma");
    expect(normalized.professionalSummary).toBe(
      "Full-stack engineer focused on distributed systems and AI tooling."
    );
    expect(normalized.education[0]).toEqual({
      school: "IIT Delhi",
      degree: "B.Tech",
      major: "Computer Science",
      startYear: "2020",
      endYear: "2024",
      gpa: "9.1",
      relevantCoursework: [],
    });
    expect(normalized.experience[0]).toEqual({
      company: "Acme Corp",
      role: "Software Engineer",
      startYear: "2024",
      endYear: "Present",
      city: "Bengaluru",
      country: "India",
      description: "Built low-latency APIs\nReduced p99 latency by 40%",
    });
    expect(normalized.projects[0]).toEqual({
      name: "AI Code Reviewer",
      startYear: "2023",
      endYear: "2024",
      description: "Automated PR reviews using LLMs",
      techStack: ["TypeScript", "Bun", "React"],
    });
  });

  it("should validate a complete profile payload with role and Zod", () => {
    const result = ProfilePayloadSchema.safeParse({
      userId: "user_123",
      role: "ML",
      fullName: "Paras Rana",
      email: "paras@example.com",
      phone: "+91 9999999999",
      linkedinUrl: "https://linkedin.com/in/parasrana",
      professionalSummary: "Software engineer building AI-native developer tools.",
      education: [
        {
          school: "State University",
          degree: "B.S.",
          major: "Computer Science",
          startYear: "2021",
          endYear: "2025",
          gpa: "3.9",
        },
      ],
      experience: [
        {
          company: "TechLabs",
          role: "Backend Intern",
          startYear: "2024",
          endYear: "2024",
          city: "San Francisco",
          country: "USA",
          description: "Designed REST endpoints and PostgreSQL schemas.",
        },
      ],
      projects: [
        {
          name: "Voice Interviewer",
          startYear: "2024",
          endYear: "2025",
          description: "Real-time AI technical interview platform.",
          techStack: ["React", "TypeScript"],
        },
      ],
      skills: ["TypeScript", "React", "Prisma"],
      achievements: ["Hackathon Winner"],
    });

    expect(result.success).toBe(true);
  });

  it("should extract heuristic fields when GEMINI_API_KEY is unavailable", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "";

    try {
      const sampleText = `
Jane Doe
jane.doe@example.com | +1 (555) 234-5678 | https://www.linkedin.com/in/janedoe

Professional Summary
Senior full-stack developer experienced in TypeScript, React, and PostgreSQL.

Education
Stanford University
M.S. in Computer Science 2020 - 2022 GPA: 3.95

Experience
CloudScale Inc
Senior Engineer 2022 - Present
Led backend architecture.
`;
      const parsed = await parseResume(sampleText);
      expect(parsed.name).toBe("Jane Doe");
      expect(parsed.email).toBe("jane.doe@example.com");
      expect(parsed.linkedin).toBe("https://www.linkedin.com/in/janedoe");
      expect(parsed.professionalSummary).toContain("Senior full-stack developer");
      expect(parsed.skills).toContain("TypeScript");
    } finally {
      process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it("should format database profile records cleanly with defaults", () => {
    const formatted = formatProfileRecord({
      id: "prof_1",
      userId: "user_1",
      role: "DATA_ENGINEER",
      fullName: null,
      email: "user@example.com",
      phone: null,
      linkedinUrl: null,
      githubUrl: null,
      portfolioUrl: null,
      professionalSummary: null,
      resumeFileName: null,
      education: [{ institution: "MIT", degree: "B.S.", cgpa: "4.0" }],
      experience: null,
      projects: [{ title: "Compiler" }],
      skills: ["Rust"],
      achievements: null,
    });

    expect(formatted.role).toBe("DATA_ENGINEER");
    expect(formatted.fullName).toBe("");
    expect(formatted.education[0]?.school).toBe("MIT");
    expect(formatted.education[0]?.gpa).toBe("4.0");
    expect(formatted.projects[0]?.name).toBe("Compiler");
    expect(formatted.experience).toEqual([]);
  });

  it("should validate CreateInterviewFromProfileSchema duration and interviewerStyle", () => {
    const valid = CreateInterviewFromProfileSchema.safeParse({
      role: "ML",
      targetRole: "Staff ML Engineer",
      durationMinutes: 45,
      interviewerStyle: "TOUGH",
      fullName: "Paras Rana",
    });
    expect(valid.success).toBe(true);

    const badDuration = CreateInterviewFromProfileSchema.safeParse({
      role: "SDE",
      durationMinutes: 25,
      interviewerStyle: "FRIENDLY",
      fullName: "Paras Rana",
    });
    expect(badDuration.success).toBe(false);

    const badStyle = CreateInterviewFromProfileSchema.safeParse({
      role: "SDE",
      durationMinutes: 30,
      interviewerStyle: "AGGRESSIVE",
      fullName: "Paras Rana",
    });
    expect(badStyle.success).toBe(false);
  });
});
