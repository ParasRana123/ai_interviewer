# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **AI Technical Interviewer**, please do **not** open a public GitHub issue with exploit details.

Instead, please report it privately to the repository maintainer via GitHub or email (`parasrana579@gmail.com`) with:
- A clear description of the vulnerability and potential impact.
- Minimal steps to reproduce.
- Any suggested remediation if known.

## Security Controls Implemented

- **File Uploads**: Resume uploads on `/api/v1/upload-resume` and `/api/v1/profile/upload-resume` use Multer memory storage with a `10 MB` file size limit (`413` on overflow) and PDF MIME/extension filtering (`400` on invalid types).
- **Rate Limiting**: In-memory per-IP rate limiting (`apps/backend/middleware/rateLimit.ts`) protects AI/upload routes (`30 req/min` on interview AI routes, `25 req/min` on profile resume extraction, `120 req/min` general API limit).
- **Input Validation**: Request bodies and route parameters (`interviewId` UUIDs, `userId`, `ProfileRole`, message length bounds, and profile payloads) are validated with Zod and regex checks.
- **External Query Safety**: LeetCode GraphQL enrichment uses parameterized GraphQL variables (`$username: String!`) and GitHub/Codeforces lookups sanitize handles with `encodeURIComponent`.
- **CORS & HTTP Headers**: Production mode enforces `ALLOWED_ORIGINS` / `FRONTEND_URL` / `CORS_ORIGIN` / `*.vercel.app`, disables `X-Powered-By`, and sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.
- **Authentication & Ownership Enforcement**:
  - Frontend attaches the active Clerk session token (`Authorization: Bearer <jwt>`) on every API request via [api.ts](apps/frontend/src/lib/api.ts) and [ClerkProviderWithRouter.tsx](apps/frontend/src/components/auth/ClerkProviderWithRouter.tsx).
  - Backend middleware ([auth.ts](apps/backend/middleware/auth.ts)) cryptographically verifies Clerk `RS256` JWTs against `CLERK_JWT_KEY` (PEM) or JWKS (`CLERK_JWKS_URL`, `CLERK_PUBLISHABLE_KEY` domain, or `CLERK_SECRET_KEY`), rejects invalid/expired tokens with `401`, and enforces per-user ownership (`403`) on `/profile/*` and user-owned `Interview` sessions.
  - Set `AUTH_REQUIRED=true` in production to reject unauthenticated requests without a Bearer token.

## Hardening Roadmap

- Migrate in-memory rate limiting ([rateLimit.ts](apps/backend/middleware/rateLimit.ts)) to a shared Redis store when scaling across multiple backend replicas.
- Add periodic audit logging and automated secret scanning in CI.
