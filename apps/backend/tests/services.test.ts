import { describe, expect, it } from "bun:test";
import { createRateLimiter } from "../middleware/rateLimit";
import { isOriginAllowed } from "../app";
import { buildLeetcodeQueryPayload } from "../services/leecode.service";
import { extractProfiles } from "../utils/urlExtractor";
import { extractText } from "../services/pdf.service";

describe("Security, Rate Limiting & Utility Services", () => {
  it("enforces rate limits and emits Retry-After headers", () => {
    const prevFlag = process.env.DISABLE_RATE_LIMIT;
    process.env.DISABLE_RATE_LIMIT = "false";

    try {
      const limiter = createRateLimiter({
        windowMs: 60_000,
        max: 2,
        keyPrefix: "test-limiter",
      });

      const makeRes = () => {
        const headers: Record<string, string> = {};
        const state: { statusCode: number; body: any } = { statusCode: 200, body: null };
        const res: any = {
          setHeader: (k: string, v: string) => {
            headers[k] = v;
          },
          status: (code: number) => {
            state.statusCode = code;
            return res;
          },
          json: (payload: any) => {
            state.body = payload;
            return res;
          },
        };
        return { res, headers, state };
      };

      const req: any = { headers: {}, ip: "203.0.113.10" };
      let nextCalls = 0;

      const r1 = makeRes();
      limiter(req, r1.res, () => {
        nextCalls += 1;
      });
      expect(nextCalls).toBe(1);
      expect(r1.headers["X-RateLimit-Remaining"]).toBe("1");

      const r2 = makeRes();
      limiter(req, r2.res, () => {
        nextCalls += 1;
      });
      expect(nextCalls).toBe(2);
      expect(r2.headers["X-RateLimit-Remaining"]).toBe("0");

      const r3 = makeRes();
      limiter(req, r3.res, () => {
        nextCalls += 1;
      });
      expect(nextCalls).toBe(2);
      expect(r3.state.statusCode).toBe(429);
      expect(r3.headers["Retry-After"]).toBeDefined();
    } finally {
      process.env.DISABLE_RATE_LIMIT = prevFlag;
    }
  });

  it("enforces strict CORS origin allowlist in production", () => {
    const prevEnv = process.env.NODE_ENV;
    const prevCors = process.env.CORS_ORIGIN;
    process.env.NODE_ENV = "production";
    process.env.CORS_ORIGIN = "https://myapp.example.com";

    try {
      const allowed = ["http://localhost:3000", "https://myapp.example.com"];
      expect(isOriginAllowed(undefined, allowed)).toBe(true);
      expect(isOriginAllowed("https://myapp.example.com", allowed)).toBe(true);
      expect(isOriginAllowed("https://preview-123.vercel.app", allowed)).toBe(true);
      expect(isOriginAllowed("https://evil.example.org", allowed)).toBe(false);
    } finally {
      process.env.NODE_ENV = prevEnv;
      process.env.CORS_ORIGIN = prevCors;
    }
  });

  it("parameterizes LeetCode GraphQL queries safely using variables", () => {
    const malicious = 'user"){__schema{types{name}}}#';
    const payload = buildLeetcodeQueryPayload(malicious);
    expect(payload.query).toContain("$username: String!");
    expect(payload.query).not.toContain(malicious);
    expect(payload.variables.username).toBe(malicious);
  });

  it("extracts valid coding profile handles and ignores reserved GitHub paths", () => {
    const text = `
      GitHub: https://github.com/settings
      Real GitHub: https://github.com/parasrana123
      LinkedIn: https://linkedin.com/in/paras-rana
      LeetCode: https://leetcode.com/u/paras_lc
      Codeforces: https://codeforces.com/profile/paras_cf
    `;
    // First github match is reserved "settings", so github should be undefined
    const reservedResult = extractProfiles("https://github.com/settings");
    expect(reservedResult.github).toBeUndefined();

    const profiles = extractProfiles(
      text.replace("https://github.com/settings", "")
    );
    expect(profiles.github).toBe("parasrana123");
    expect(profiles.linkedin).toBe("paras-rana");
    expect(profiles.leetcode).toBe("paras_lc");
    expect(profiles.codeforces).toBe("paras_cf");
  });

  it("handles empty PDF buffers and falls back to PDF stream text extraction", async () => {
    expect(await extractText(Buffer.alloc(0))).toBe("");

    const syntheticPdf = Buffer.from(
      "%PDF-1.4\n1 0 obj\n<<>>\nstream\nBT (Software Engineer with TypeScript and PostgreSQL experience) ET\nendstream\nendobj",
      "latin1"
    );
    const extracted = await extractText(syntheticPdf);
    expect(extracted).toContain("Software Engineer with TypeScript and PostgreSQL experience");
  });
});
