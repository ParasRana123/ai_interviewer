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
- **Secret Hygiene**: `.env` files are excluded via `.gitignore`; frontend environment variables only store the public Clerk publishable key (`BUN_PUBLIC_CLERK_PUBLISHABLE_KEY`) and backend URL.

## Known Auth Boundary & Hardening Roadmap

- Authentication on the frontend is enforced by Clerk (`ProtectedRoute.tsx`), while backend `/profile/*` and `/interview/*` endpoints currently validate `userId` and `interviewId` formats without verifying Clerk Bearer JWTs (`CLERK_SECRET_KEY`).
- Planned hardening includes adding backend Clerk JWT verification middleware and migrating in-memory rate limiting to a shared store (e.g., Redis) for multi-instance deployments.
