import crypto from "crypto";
import type { Server } from "http";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { createApp } from "../app";
import {
  deriveJwksUrlFromPublishableKey,
  setTestJwksOverride,
  verifyClerkJwt,
} from "../middleware/auth";

function toBase64Url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function signTestJwt(
  payload: Record<string, unknown>,
  privateKey: crypto.KeyObject,
  kid = "test-kid-1"
): string {
  const header = toBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT", kid }));
  const body = toBase64Url(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;
  const signature = crypto.sign("RSA-SHA256", Buffer.from(signingInput), privateKey);
  return `${signingInput}.${toBase64Url(signature)}`;
}

describe("Backend Authentication & Ownership Hardening", () => {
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
    setTestJwksOverride([{ ...jwk, kty: "RSA", kid: "test-kid-1", alg: "RS256", use: "sig" }]);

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

  it("derives Clerk JWKS URL from publishable keys", () => {
    const samplePk = "pk_test_c3VubnktaGlwcG8tNTkwNy5jbGVyay5hY2NvdW50cy5kZXYk";
    expect(deriveJwksUrlFromPublishableKey(samplePk)).toBe(
      "https://sunny-hippo-5907.clerk.accounts.dev/.well-known/jwks.json"
    );
    expect(deriveJwksUrlFromPublishableKey("invalid-key")).toBeNull();
  });

  it("verifies valid RS256 JWTs and rejects expired or tampered tokens", async () => {
    const now = Math.floor(Date.now() / 1000);
    const validToken = signTestJwt(
      { sub: "user_alice", sid: "sess_1", exp: now + 300, iat: now },
      privateKey
    );
    const session = await verifyClerkJwt(validToken);
    expect(session.userId).toBe("user_alice");
    expect(session.sessionId).toBe("sess_1");

    const expiredToken = signTestJwt(
      { sub: "user_alice", exp: now - 120, iat: now - 200 },
      privateKey
    );
    expect(verifyClerkJwt(expiredToken)).rejects.toThrow("expired");

    const parts = validToken.split(".");
    const tamperedPayload = toBase64Url(
      JSON.stringify({ sub: "user_admin", sid: "sess_1", exp: now + 300 })
    );
    const tamperedToken = `${parts[0]}.${tamperedPayload}.${parts[2]}`;
    expect(verifyClerkJwt(tamperedToken)).rejects.toThrow("Invalid JWT signature");
  });

  it("returns 401 when Bearer token is missing or invalid under AUTH_REQUIRED=true", async () => {
    const missingRes = await fetch(`${baseUrl}/api/v1/profile/user_alice`);
    expect(missingRes.status).toBe(401);

    const invalidRes = await fetch(`${baseUrl}/api/v1/profile/user_alice`, {
      headers: { Authorization: "Bearer not.a.jwt" },
    });
    expect(invalidRes.status).toBe(401);

    const interviewRes = await fetch(
      `${baseUrl}/api/v1/interview/details/11111111-1111-4111-8111-111111111111`
    );
    expect(interviewRes.status).toBe(401);
  });

  it("returns 403 when an authenticated user attempts to access or modify another user's profile", async () => {
    const now = Math.floor(Date.now() / 1000);
    const aliceToken = signTestJwt({ sub: "user_alice", exp: now + 300 }, privateKey);

    const getOtherRes = await fetch(`${baseUrl}/api/v1/profile/user_bob`, {
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    expect(getOtherRes.status).toBe(403);

    const putOtherRes = await fetch(`${baseUrl}/api/v1/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aliceToken}`,
      },
      body: JSON.stringify({ userId: "user_bob", role: "SDE", fullName: "Bob" }),
    });
    expect(putOtherRes.status).toBe(403);

    const deleteOtherRes = await fetch(`${baseUrl}/api/v1/profile/user_bob/SDE`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    expect(deleteOtherRes.status).toBe(403);
  });

  it("allows authenticated users past auth & ownership checks for their own resources", async () => {
    const now = Math.floor(Date.now() / 1000);
    const aliceToken = signTestJwt({ sub: "user_alice", exp: now + 300 }, privateKey);

    // Malformed interviewId reaches route validation (400) rather than failing auth (401)
    const badIdRes = await fetch(`${baseUrl}/api/v1/interview/details/not-a-uuid`, {
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    expect(badIdRes.status).toBe(400);

    // Empty body on PUT profile reaches Zod validation (400) rather than failing auth (401)
    const badProfileRes = await fetch(`${baseUrl}/api/v1/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aliceToken}`,
      },
      body: JSON.stringify({ userId: "user_alice", role: "INVALID_ROLE" }),
    });
    expect(badProfileRes.status).toBe(400);
  });
});
