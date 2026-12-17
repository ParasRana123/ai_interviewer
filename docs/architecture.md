# Architecture Documentation

This document describes the actual implemented architecture, data flows, database schema, AI integration, voice pipeline, and design trade-offs of the **AI Technical Interviewer** monorepo.

---

## 1. High-Level System Architecture

The repository is structured as a **Bun + Turborepo** monorepo with two deployable applications (`apps/frontend` and `apps/backend`) and shared workspace tooling (`packages/ui`, `packages/typescript-config`, `packages/eslint-config`).

```mermaid
flowchart LR
  subgraph Browser["Browser Client (React 19 + Clerk + Web Speech API)"]
    UI["Pages: Home, Profile, Form, Interview, Result"]
    STT["Web Speech STT (useSpeechRecognition)"]
    TTS["Web Speech TTS (useSpeechSynthesis)"]
    Audio["Web Audio API Visualizer (UserCallTile)"]
  end

  subgraph Edge["Vercel / Static Host"]
    Proxy["vercel.json Rewrites (/api/v1/* -> Render)"]
  end

  subgraph Backend["Backend API (Bun + Express 5)"]
    App["app.ts (CORS, Security Headers, Rate Limiter)"]
    ResumeRoutes["routes/resume.ts"]
    ProfileRoutes["routes/profile.ts"]
    UploadMW["middleware/upload.ts (Multer PDF 10MB)"]
    PDF["services/pdf.service.ts"]
    LLM["services/llm.service.ts"]
    InterviewSvc["services/interview.service.ts"]
    DialogMgr["services/dialog.manager.ts"]
    ProfileSvc["services/profile.service.ts"]
    Eval["result.ts (calculateResult)"]
    Enrich["github / leecode / codeforces services"]
  end

  subgraph External["External Services & Storage"]
    Clerk["Clerk Auth"]
    Gemini["Google Gemini API (@google/generative-ai)"]
    PG[("PostgreSQL (Prisma ORM + @prisma/adapter-pg)")]
    ExtProfiles["GitHub / LeetCode / Codeforces APIs"]
  end

  UI <--> Clerk
  UI --> Proxy --> App
  UI -. "Direct local / custom URL" .-> App
  STT --> UI --> TTS
  Audio --> UI

  App --> ResumeRoutes
  App --> ProfileRoutes
  ResumeRoutes --> UploadMW --> PDF --> LLM
  ResumeRoutes --> Enrich --> ExtProfiles
  ResumeRoutes --> InterviewSvc --> DialogMgr
  ResumeRoutes --> Eval
  ProfileRoutes --> UploadMW
  ProfileRoutes --> ProfileSvc --> PDF

  LLM --> Gemini
  InterviewSvc --> Gemini
  Eval --> Gemini
  ResumeRoutes --> PG
  ProfileSvc --> PG
```

---

## 2. Frontend / Backend Communication

- **API URL Resolution** (`apps/frontend/src/lib/config.ts`):
  1. Runtime `localStorage` override (`AI_INTERVIEWER_BACKEND_URL`, configurable via `BackendSettingsModal.tsx`).
  2. Build-time environment variables (`VITE_BACKEND_URL`, `REACT_APP_BACKEND_URL`, `BACKEND_URL`) inlined by `apps/frontend/build.ts`.
  3. Window global (`window.__BACKEND_URL__`) if injected.
  4. Non-localhost hostname fallback (`DEFAULT_PRODUCTION_BACKEND_URL`), otherwise `http://localhost:3001`.
- **Versioned Endpoint Fallback** (`apps/frontend/src/lib/api.ts`):
  - `requestWithApiFallback` calls `/api/v1<path>` first and falls back to `<path>` if a `404` occurs.
  - On the backend (`apps/backend/app.ts`), routers are mounted on `/api/v1`, `/api`, and `/` so direct calls, Vercel proxy rewrites (`vercel.json`), and local dev servers resolve identically.
- **Cold-Start Resilience**:
  - `Form.tsx` dispatches a background `/health` ping on mount to wake sleeping Render free-tier instances and retries resume upload on transient network/timeout errors with exponential backoff.

---

## 3. Modules & Responsibilities

### Backend (`apps/backend/`)

| Module | Responsibility |
| :--- | :--- |
| `index.ts` | Loads `dotenv`, starts the HTTP server on `HOST=0.0.0.0`, and handles `SIGTERM`/`SIGINT`. |
| `app.ts` | Builds the Express 5 app (`createApp()`), security headers, strict CORS allowlist, JSON body limits, HTTP logging, health checks, and route mounting. |
| `middleware/rateLimit.ts` | Fixed-window in-memory IP rate limiter emitting `X-RateLimit-*` and `Retry-After` headers. |
| `middleware/upload.ts` | Shared Multer memory-storage PDF upload middleware (`10 MB` cap, MIME/extension filtering, clean 400/413 responses). |
| `routes/resume.ts` | Interview lifecycle endpoints (`/upload-resume`, `/interview/start/:id`, `/interview/respond/:id`, `/interview/details/:id`, `/result/:id`, legacy `/session/:id` & `/session1/:id`) with UUID and Zod validation. |
| `routes/profile.ts` | Multi-role candidate profile CRUD and resume auto-fill endpoints (`/profile/:userId`, `/profile`, `/profile/:userId/:role`, `/profile/upload-resume`). |
| `services/pdf.service.ts` | Extracts text from PDF buffers via `pdf-parse` (`PDFParse`) with regex `BT..ET` stream and ASCII fallback. |
| `services/llm.service.ts` | Extracts structured resume JSON using Gemini (`gemini-2.5-flash` / `1.5-flash` / `2.0-flash`) within a 15s timeout, normalizing into `Profile` / `Interview` shapes, with regex/section heuristics fallback. |
| `services/interview.service.ts` | Initializes interview greetings, enforces 6-second user turn deduplication, prompts Gemini for concise spoken replies, and falls back to `dialog.manager.ts`. |
| `services/dialog.manager.ts` | Deterministic NLU classifier (`AUDIO_CHECK`, `CORRECTION`, `REPEAT_REQUEST`, `GREETING`, `WRAP_UP`, `BRIEF_RESPONSE`, `TECHNICAL_EXPLANATION`), semantic topic matcher, and anti-repetition fallback generator. |
| `services/profile.service.ts` | Normalizes, queries, upserts, and deletes role-scoped (`SDE`, `ML`, `DATA_ENGINEER`) candidate profiles in PostgreSQL. |
| `result.ts` | Evaluates interview transcripts via Gemini JSON mode (score `0-10`, `feedback`, `strengths`, `improvements`) with an adaptive heuristic fallback when quota/key is unavailable. |
| `services/github.service.ts`, `leecode.service.ts`, `codeforces.service.ts` | Fetches public developer stats concurrently (`Promise.allSettled`) with handle validation and parameterized LeetCode GraphQL variables. |

### Frontend (`apps/frontend/src/`)

| Module | Responsibility |
| :--- | :--- |
| `App.tsx` | Configures `ThemeProvider`, `BrowserRouter`, `ClerkProviderWithRouter`, protected routes (`/ai-interview`, `/profile`, `/interview/:interviewId`, `/result/:interviewId`), and `Toaster`. |
| `components/Home.tsx` & `Landing.tsx` | Signed-out landing page and signed-in tool hub (AI Interview + Candidate Profile quick access). |
| `components/Profile.tsx` & `components/profile/*` | Top-level Personal & Contact Information form followed by clean underline tabs (`SDE Resume`, `ML Resume`, `Data Engineer Resume`) that reveal extracted Education, Work Experience, Projects, Skills, and Achievements once a resume is uploaded. |
| `components/Form.tsx` | Drag-and-drop PDF uploader that starts a new `Interview` session. |
| `components/Interview.tsx` | Live 2-tile voice interview room combining Web Speech STT/TTS, Web Audio visualizer, live captions, fallback text chat drawer, and error/retry controls. |
| `components/Result.tsx` | Polls `/result/:interviewId`, deduplicates transcript turns, displays score/feedback/strengths/improvements, and exports `.md` or `.json`. |
| `lib/useSpeechRecognition.ts` & `lib/useSpeechSynthesis.ts` | Browser speech hooks managing continuous recognition, silence auto-commit, voice selection, autoplay unlock, and Chromium synthesis watchdog. |

---

## 4. Database Schema & Interactions

Prisma connects to PostgreSQL via `@prisma/adapter-pg` (`apps/backend/prisma/db.ts`).

```mermaid
erDiagram
  Interview {
    String id PK
    String name
    String email
    String phone
    Json education
    Json experience
    Json projects
    Json skills
    Json achievements
    Json codingProfiles
    InterviewStatus status
    Int score
    String feedback
    DateTime createdAt
    DateTime updatedAt
  }

  Message {
    String id PK
    String message
    MessageRole type
    String interviewId FK
    DateTime createdAt
  }

  Profile {
    String id PK
    String userId
    ProfileRole role
    String fullName
    String email
    String phone
    String linkedinUrl
    String githubUrl
    String portfolioUrl
    String professionalSummary
    String resumeFileName
    Json education
    Json experience
    Json projects
    Json skills
    Json achievements
    DateTime createdAt
    DateTime updatedAt
  }

  Interview ||--o{ Message : "has conversations"
```

- `Profile` enforces `@@unique([userId, role])` where `ProfileRole` is `SDE | ML | DATA_ENGINEER`, allowing each Clerk user to maintain 1, 2, or all 3 role-specific resumes independently.

---

## 5. Voice & Interview Data Flow

```mermaid
sequenceDiagram
  actor Candidate
  participant Browser as Interview.tsx (STT + TTS)
  participant API as Backend (/api/v1/interview/*)
  participant AI as Gemini / DialogManager
  participant DB as PostgreSQL

  Candidate->>Browser: Opens /interview/:interviewId
  Browser->>API: POST /interview/start/:interviewId
  API->>DB: Load Interview + Messages
  API->>AI: Generate opening greeting
  AI-->>API: Plain-text greeting
  API->>DB: Save ASSISTANT message + status=INPROGRESS
  API-->>Browser: Greeting + candidate metadata
  Browser->>Candidate: Speak greeting via speechSynthesis (mic paused)
  Browser->>Browser: Resume SpeechRecognition after TTS onend

  Candidate->>Browser: Speaks answer (1.8s silence auto-commit)
  Browser->>Browser: Stop STT & deduplicate (< 3.5s)
  Browser->>API: POST /interview/respond/:interviewId
  API->>DB: Check 6s deduplication guard & save USER message
  API->>AI: Prompt Gemini (fallback to DialogManager)
  AI-->>API: Concise plain-text follow-up question
  API->>DB: Save ASSISTANT message
  API-->>Browser: Reply + detected intent
  Browser->>Candidate: Speak reply via TTS, then resume STT
```

---

## 6. Key Design Decisions & Trade-Offs

1. **Browser Web Speech APIs vs. Paid Cloud STT/TTS**:
   - *Decision*: Use `SpeechRecognition` and `speechSynthesis` in the browser instead of Deepgram/Whisper/ElevenLabs.
   - *Trade-off*: Zero API cost and low latency, at the expense of requiring Chromium/Safari-compatible browsers over HTTPS and providing an explicit in-call text chat drawer fallback when STT is unavailable.
2. **Gemini Multi-Model Retry + Deterministic Fallback**:
   - *Decision*: Attempt `gemini-2.5-flash` (and fallback Gemini models) with timeouts, falling back to `dialog.manager.ts` (for interview turns), `extractHeuristics` (for resume parsing), and `calculateResult` adaptive scoring (for evaluations).
   - *Trade-off*: Keeps demos and tests functional under free-tier quota limits or offline CI, while trading generative depth when the fallback triggers.
3. **In-Memory Rate Limiter**:
   - *Decision*: Fixed-window IP map inside Express (`middleware/rateLimit.ts`) with no Redis dependency.
   - *Trade-off*: Zero operational overhead on single-instance deployments (Render), but limits are per-process and would require a shared Redis store if horizontally scaled.
4. **Clerk RS256 Backend Auth Hardening**:
   - *Decision*: Frontend attaches Clerk session JWTs via `Authorization: Bearer <token>`; backend (`middleware/auth.ts`) verifies `RS256` signatures using Node/Bun `crypto` against Clerk JWKS or `CLERK_JWT_KEY` and enforces `userId` ownership on `/profile/*` and `Interview.userId`.
   - *Trade-off*: Zero external auth-SDK runtime dependencies and seamless offline/test mode when `AUTH_REQUIRED=false`, while enabling strict `401`/`403` enforcement in production (`AUTH_REQUIRED=true`).
