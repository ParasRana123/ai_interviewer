import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "http";
import { createApp } from "../app";

describe("Backend HTTP API Integration & Validation", () => {
  let server: Server;
  let baseUrl: string;
  const prevNodeEnv = process.env.NODE_ENV;
  const prevDisableRateLimit = process.env.DISABLE_RATE_LIMIT;

  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    process.env.DISABLE_RATE_LIMIT = "true";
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
    process.env.NODE_ENV = prevNodeEnv;
    process.env.DISABLE_RATE_LIMIT = prevDisableRateLimit;
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("serves health endpoints and security headers", async () => {
    for (const path of ["/health", "/healthz", "/api/health", "/api/v1/health"]) {
      const res = await fetch(`${baseUrl}${path}`);
      expect(res.status).toBe(200);
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("x-frame-options")).toBe("DENY");
      expect(res.headers.get("x-powered-by")).toBeNull();
      const body = (await res.json()) as { status: string; engine: string };
      expect(body.status).toBe("healthy");
      expect(body.engine).toContain("Gemini");
    }
  });

  it("returns 404 JSON for unknown endpoints", async () => {
    const res = await fetch(`${baseUrl}/api/v1/does-not-exist`);
    expect(res.status).toBe(404);
    const body = (await res.json()) as { success: boolean; error: string };
    expect(body.success).toBe(false);
    expect(body.error).toBe("Endpoint not found");
  });

  it("rejects missing or non-PDF resume uploads on /api/v1/upload-resume", async () => {
    const emptyRes = await fetch(`${baseUrl}/api/v1/upload-resume`, { method: "POST" });
    expect(emptyRes.status).toBe(400);

    const form = new FormData();
    form.append("resume", new Blob(["plain text"], { type: "text/plain" }), "notes.txt");
    const badTypeRes = await fetch(`${baseUrl}/api/v1/upload-resume`, {
      method: "POST",
      body: form,
    });
    expect(badTypeRes.status).toBe(400);
    const badBody = (await badTypeRes.json()) as { error: string };
    expect(badBody.error).toContain("Invalid file type");
  });

  it("validates profile endpoints against invalid userId, role, and payload", async () => {
    const badUserRes = await fetch(`${baseUrl}/api/v1/profile/invalid!user`);
    expect(badUserRes.status).toBe(400);

    const badPutRes = await fetch(`${baseUrl}/api/v1/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: "", fullName: "Test" }),
    });
    expect(badPutRes.status).toBe(400);

    const badDeleteRoleRes = await fetch(`${baseUrl}/api/v1/profile/user_123/INVALID_ROLE`, {
      method: "DELETE",
    });
    expect(badDeleteRoleRes.status).toBe(400);

    const form = new FormData();
    form.append("resume", new Blob(["%PDF-1.4"], { type: "application/pdf" }), "resume.pdf");
    form.append("role", "UNKNOWN_ROLE");
    const badUploadRoleRes = await fetch(`${baseUrl}/api/v1/profile/upload-resume`, {
      method: "POST",
      body: form,
    });
    expect(badUploadRoleRes.status).toBe(400);
  });

  it("validates UUID interviewId and message content on interview routes", async () => {
    const badStart = await fetch(`${baseUrl}/api/v1/interview/start/not-a-uuid`, {
      method: "POST",
    });
    expect(badStart.status).toBe(400);

    const badDetails = await fetch(`${baseUrl}/api/v1/interview/details/12345`);
    expect(badDetails.status).toBe(400);

    const badResult = await fetch(`${baseUrl}/api/v1/result/12345`);
    expect(badResult.status).toBe(400);

    const validUuid = "11111111-1111-4111-8111-111111111111";
    const emptyMsgRes = await fetch(`${baseUrl}/api/v1/interview/respond/${validUuid}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "   " }),
    });
    expect(emptyMsgRes.status).toBe(400);
  });

  it("validates /interview/parse-preview and /interview/create-from-profile inputs", async () => {
    const emptyPreviewRes = await fetch(`${baseUrl}/api/v1/interview/parse-preview`, {
      method: "POST",
    });
    expect(emptyPreviewRes.status).toBe(400);

    const badRoleForm = new FormData();
    badRoleForm.append(
      "resume",
      new Blob(["%PDF-1.4\nBT (Test Resume) ET"], { type: "application/pdf" }),
      "resume.pdf"
    );
    badRoleForm.append("role", "INVALID_ROLE");
    const badRolePreviewRes = await fetch(`${baseUrl}/api/v1/interview/parse-preview`, {
      method: "POST",
      body: badRoleForm,
    });
    expect(badRolePreviewRes.status).toBe(400);

    const validForm = new FormData();
    validForm.append(
      "resume",
      new Blob(["%PDF-1.4\nBT (Alex Rivera\nalex@example.com\nTypeScript React) ET"], {
        type: "application/pdf",
      }),
      "alex.pdf"
    );
    validForm.append("role", "ML");
    const okPreviewRes = await fetch(`${baseUrl}/api/v1/interview/parse-preview`, {
      method: "POST",
      body: validForm,
    });
    expect(okPreviewRes.status).toBe(200);
    const previewJson = (await okPreviewRes.json()) as {
      success: boolean;
      role: string;
      data: { resumeFileName: string };
    };
    expect(previewJson.success).toBe(true);
    expect(previewJson.role).toBe("ML");
    expect(previewJson.data.resumeFileName).toBe("alex.pdf");

    const invalidCreateRes = await fetch(`${baseUrl}/api/v1/interview/create-from-profile`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "SDE", fullName: "   " }),
    });
    expect(invalidCreateRes.status).toBe(400);

    const invalidDurationRes = await fetch(`${baseUrl}/api/v1/interview/create-from-profile`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: "ML",
        targetRole: "ML Engineer",
        durationMinutes: 20,
        interviewerStyle: "REALISTIC",
        fullName: "Alex Rivera",
      }),
    });
    expect(invalidDurationRes.status).toBe(400);

    const invalidStyleRes = await fetch(`${baseUrl}/api/v1/interview/create-from-profile`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: "SDE",
        durationMinutes: 30,
        interviewerStyle: "UNKNOWN_STYLE",
        fullName: "Alex Rivera",
      }),
    });
    expect(invalidStyleRes.status).toBe(400);
  });
});
