import crypto from "crypto";
import type { Server } from "http";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { createApp } from "../app";
import { setTestJwksOverride } from "../middleware/auth";
import {
  extractFeedbackSummary,
  formatInterviewHistoryRow,
} from "../services/history.service";

function toBase64Url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function signTestJwt(payload: Record<string, unknown>, privateKey: crypto.KeyObject): string {
  const header = toBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "hist-kid-1" }));
  const body = toBase64Url(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;
  const sig = crypto.sign("RSA-SHA256", Buffer.from(signingInput), privateKey);
  return `${signingInput}.${toBase64Url(sig)}`;
}

describe("Interview History Service & API", () => {
  it("extracts feedback summary from JSON and plain-text feedback values", () => {
    const jsonFeedback = JSON.stringify({
      feedback: "Strong system design clarity across distributed queues.",
      strengths: ["Clear partitioning strategy"],
      improvements: ["Discuss failure recovery"],
    });
    expect(extractFeedbackSummary(jsonFeedback)).toBe(
      "Strong system design clarity across distributed queues."
    );
    expect(extractFeedbackSummary("Plain text feedback")).toBe("Plain text feedback");
    expect(extractFeedbackSummary(null)).toBe("");
  });

  it("formats database interview rows with defaults and conversation counts", () => {
    const createdAt = new Date("2026-12-20T09:30:00Z");
    const formatted = formatInterviewHistoryRow({
      id: "11111111-1111-4111-8111-111111111111",
      role: "ML",
      targetRole: null,
      durationMinutes: 45,
      interviewerStyle: "TOUGH",
      name: "Paras Rana",
      status: "DONE",
      score: 9,
      feedback: JSON.stringify({ feedback: "Great ML evaluation intuition." }),
      createdAt,
      updatedAt: createdAt,
      _count: { conversations: 6 },
    });

    expect(formatted.role).toBe("ML");
    expect(formatted.targetRole).toBe("Machine Learning Engineer");
    expect(formatted.durationMinutes).toBe(45);
    expect(formatted.interviewerStyle).toBe("TOUGH");
    expect(formatted.score).toBe(9);
    expect(formatted.messageCount).toBe(6);
    expect(formatted.feedbackSummary).toBe("Great ML evaluation intuition.");
  });

  describe("HTTP /api/v1/interview/history/:userId authorization and validation", () => {
    let server: Server;
    let baseUrl: string;
    let privateKey: crypto.KeyObject;
    const prevAuthRequired = process.env.AUTH_REQUIRED;
    const prevDisableRateLimit = process.env.DISABLE_RATE_LIMIT;
    const prevNodeEnv = process.env.NODE_ENV;

    beforeAll(async () => {
      process.env.NODE_ENV = "test";
      process.env.AUTH_REQUIRED = "true";
      process.env.DISABLE_RATE_LIMIT = "true";

      const keyPair = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
      privateKey = keyPair.privateKey;
      const jwk = keyPair.publicKey.export({ format: "jwk" }) as Record<string, string>;
      setTestJwksOverride([{ ...jwk, kty: "RSA", kid: "hist-kid-1", alg: "RS256", use: "sig" }]);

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
      process.env.NODE_ENV = prevNodeEnv;
      if (server) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    it("rejects unauthenticated requests with 401 and cross-user requests with 403", async () => {
      const unauthRes = await fetch(`${baseUrl}/api/v1/interview/history/user_alice`);
      expect(unauthRes.status).toBe(401);

      const now = Math.floor(Date.now() / 1000);
      const aliceToken = signTestJwt({ sub: "user_alice", exp: now + 300 }, privateKey);

      const badUserRes = await fetch(`${baseUrl}/api/v1/interview/history/invalid!id`, {
        headers: { Authorization: `Bearer ${aliceToken}` },
      });
      expect(badUserRes.status).toBe(400);

      const otherUserRes = await fetch(`${baseUrl}/api/v1/interview/history/user_bob`, {
        headers: { Authorization: `Bearer ${aliceToken}` },
      });
      expect(otherUserRes.status).toBe(403);
    });
  });
});
