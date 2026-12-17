# Changelog

All notable changes to **AI Technical Interviewer** are documented in this file.

## [Unreleased]

### Added
- **Multi-Role Candidate Profile System**: Added `/profile` page with Personal & Contact Information (`fullName`, `email`, `phone`, `linkedinUrl`, `githubUrl`, `portfolioUrl`, `professionalSummary`) and clean underline tabs for **SDE Resume**, **ML Resume**, and **Data Engineer Resume** (`ProfileRole` enum + `@@unique([userId, role])` in Prisma).
- **Structured Resume Extraction**: Enhanced Gemini resume parsing (`llm.service.ts` + `prompts/prompt.ts`) and heuristic fallback to populate Education (`school`, `degree`, `major`, `startYear`, `endYear`, `gpa`), Work Experience (`company`, `role`, `startYear`, `endYear`, `city`, `country`, `description`), Projects (`name`, `startYear`, `endYear`, `description`, `techStack`), Skills, and Achievements upon upload.
- **Security & Reliability Middleware**: Added Express app factory (`apps/backend/app.ts`), in-memory IP rate limiting (`middleware/rateLimit.ts`), shared PDF upload validation (`middleware/upload.ts`), strict production CORS allowlisting, security headers, and UUID/payload validation.
- **Automated Testing & CI/CD**: Added HTTP API integration and service unit tests (`apps/backend/tests/api.integration.test.ts`, `apps/backend/tests/services.test.ts`, `apps/backend/tests/profile.test.ts`) plus GitHub Actions workflow (`.github/workflows/ci.yml`) and issue/PR templates.
- **Documentation**: Added `docs/architecture.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`, root `.env.example`, and a rewritten `README.md`.

### Changed
- Unified frontend API requests and error parsing in `apps/frontend/src/lib/api.ts`.
- Improved error/retry UX in `Interview.tsx` and `Result.tsx`, plus accessibility attributes and Escape-key support across call controls, chat drawer, and settings modal.
- Fixed TypeScript strictness issues across backend and frontend, removed unused dead files, and standardized model labeling (`Gemini 2.5 Flash`).

### Fixed
- Replaced inline GraphQL string interpolation in `leecode.service.ts` with parameterized GraphQL variables (`$username: String!`) and handle validation across GitHub/LeetCode/Codeforces services.
- Resolved Prisma client type inference issues by removing the unused Accelerate extension from `apps/backend/prisma/db.ts`.
