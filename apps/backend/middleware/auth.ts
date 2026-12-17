import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import axios from "axios";

export interface AuthenticatedSession {
  userId: string;
  sessionId?: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedSession;
    }
  }
}

interface JwkKey {
  kty: string;
  kid?: string;
  use?: string;
  alg?: string;
  n?: string;
  e?: string;
}

interface JwtHeader {
  alg?: string;
  typ?: string;
  kid?: string;
}

interface JwtPayload {
  sub?: string;
  sid?: string;
  iss?: string;
  exp?: number;
  nbf?: number;
  iat?: number;
  azp?: string;
}

const JWKS_CACHE_TTL_MS = 10 * 60 * 1000;
const CLOCK_SKEW_SECONDS = 10;

let jwksCache: { keys: JwkKey[]; fetchedAt: number; url: string } | null = null;
let testJwksOverride: JwkKey[] | null = null;

export function setTestJwksOverride(keys: JwkKey[] | null) {
  testJwksOverride = keys;
  if (!keys) {
    jwksCache = null;
  }
}

export function isAuthEnforcementEnabled(): boolean {
  if (process.env.AUTH_REQUIRED === "true") return true;
  if (process.env.AUTH_REQUIRED === "false") return false;
  return Boolean(
    process.env.CLERK_SECRET_KEY?.trim() ||
      process.env.CLERK_JWT_KEY?.trim() ||
      process.env.CLERK_JWKS_URL?.trim()
  );
}

export function deriveJwksUrlFromPublishableKey(publishableKey?: string): string | null {
  if (!publishableKey) return null;
  const match = publishableKey.trim().match(/^pk_(?:test|live)_([A-Za-z0-9+/=_-]+)$/);
  if (!match?.[1]) return null;
  try {
    const decoded = Buffer.from(match[1], "base64").toString("utf8").replace(/\$$/, "").trim();
    if (!decoded || !decoded.includes(".")) return null;
    return `https://${decoded}/.well-known/jwks.json`;
  } catch {
    return null;
  }
}

function resolveJwksUrl(issuer?: string): string | null {
  if (process.env.CLERK_JWKS_URL?.trim()) {
    return process.env.CLERK_JWKS_URL.trim();
  }
  const pubUrl = deriveJwksUrlFromPublishableKey(
    process.env.CLERK_PUBLISHABLE_KEY || process.env.BUN_PUBLIC_CLERK_PUBLISHABLE_KEY
  );
  if (pubUrl) return pubUrl;

  if (issuer && /^https:\/\/[a-z0-9.-]+$/i.test(issuer)) {
    return `${issuer.replace(/\/+$/, "")}/.well-known/jwks.json`;
  }
  if (process.env.CLERK_SECRET_KEY?.trim()) {
    return "https://api.clerk.com/v1/jwks";
  }
  return null;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
  return JSON.parse(Buffer.from(padded, "base64").toString("utf8")) as T;
}

function decodeBase64UrlBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
  return Buffer.from(padded, "base64");
}

async function fetchJwksKeys(jwksUrl: string, forceRefresh = false): Promise<JwkKey[]> {
  if (testJwksOverride) {
    return testJwksOverride;
  }

  const now = Date.now();
  if (
    !forceRefresh &&
    jwksCache &&
    jwksCache.url === jwksUrl &&
    now - jwksCache.fetchedAt < JWKS_CACHE_TTL_MS
  ) {
    return jwksCache.keys;
  }

  const headers: Record<string, string> = {};
  if (jwksUrl.startsWith("https://api.clerk.com/") && process.env.CLERK_SECRET_KEY?.trim()) {
    headers.Authorization = `Bearer ${process.env.CLERK_SECRET_KEY.trim()}`;
  }

  const { data } = await axios.get<{ keys?: JwkKey[] }>(jwksUrl, {
    headers,
    timeout: 5000,
  });

  const keys = Array.isArray(data?.keys) ? data.keys : [];
  jwksCache = { keys, fetchedAt: now, url: jwksUrl };
  return keys;
}

export async function verifyClerkJwt(token: string): Promise<AuthenticatedSession> {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new Error("Malformed JWT token");
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const header = decodeBase64UrlJson<JwtHeader>(encodedHeader);
  const payload = decodeBase64UrlJson<JwtPayload>(encodedPayload);

  if (header.alg !== "RS256") {
    throw new Error(`Unsupported JWT algorithm: ${header.alg || "none"}`);
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp === "number" && payload.exp + CLOCK_SKEW_SECONDS < nowSec) {
    throw new Error("JWT token has expired");
  }
  if (typeof payload.nbf === "number" && payload.nbf - CLOCK_SKEW_SECONDS > nowSec) {
    throw new Error("JWT token is not yet valid");
  }
  if (!payload.sub || typeof payload.sub !== "string") {
    throw new Error("JWT token missing subject (sub)");
  }

  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = decodeBase64UrlBuffer(encodedSignature);

  // 1. Support static PEM verification key if configured (CLERK_JWT_KEY)
  const staticPem = process.env.CLERK_JWT_KEY?.trim();
  if (staticPem && !testJwksOverride) {
    const formattedPem = staticPem.replace(/\\n/g, "\n");
    const isValid = crypto.verify("RSA-SHA256", Buffer.from(signingInput), formattedPem, signature);
    if (!isValid) {
      throw new Error("Invalid JWT signature");
    }
    return { userId: payload.sub, sessionId: payload.sid };
  }

  // 2. Verify against JWKS (or test override keys)
  const jwksUrl = testJwksOverride ? "test://jwks" : resolveJwksUrl(payload.iss);
  if (!jwksUrl) {
    throw new Error("Clerk JWKS endpoint is not configured on backend");
  }

  let keys = await fetchJwksKeys(jwksUrl, false);
  let matchingKey = header.kid ? keys.find((k) => k.kid === header.kid) : keys[0];

  if (!matchingKey && !testJwksOverride) {
    keys = await fetchJwksKeys(jwksUrl, true);
    matchingKey = header.kid ? keys.find((k) => k.kid === header.kid) : keys[0];
  }

  if (!matchingKey) {
    throw new Error("No matching JWK found for token kid");
  }

  const publicKey = crypto.createPublicKey({ key: matchingKey as crypto.JsonWebKey, format: "jwk" });
  const isValid = crypto.verify("RSA-SHA256", Buffer.from(signingInput), publicKey, signature);
  if (!isValid) {
    throw new Error("Invalid JWT signature");
  }

  return {
    userId: payload.sub,
    sessionId: typeof payload.sid === "string" ? payload.sid : undefined,
  };
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== "string") return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

export async function authenticateRequest(req: Request, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);

  if (!token) {
    if (isAuthEnforcementEnabled()) {
      return res.status(401).json({
        success: false,
        error: "Authentication required. Missing Bearer token.",
      });
    }
    return next();
  }

  try {
    req.auth = await verifyClerkJwt(token);
    return next();
  } catch (err: any) {
    console.warn("[Auth] Invalid or expired Bearer token:", err?.message || err);
    return res.status(401).json({
      success: false,
      error: "Invalid or expired authentication token.",
    });
  }
}

export function isAuthorizedForUser(req: Request, targetUserId: string | undefined): boolean {
  if (!req.auth?.userId) {
    return !isAuthEnforcementEnabled();
  }
  if (!targetUserId) return true;
  return req.auth.userId === targetUserId;
}
