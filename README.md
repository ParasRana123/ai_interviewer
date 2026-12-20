# AI Technical Interviewer

An interactive, voice-enabled AI technical interview and candidate profile platform powered by **Google Gemini**, **Browser Web Speech APIs**, **React 19**, **Express 5**, **Prisma**, and **PostgreSQL**.

Upload a PDF resume to extract structured skills, projects, and competitive programming profiles, manage role-specific resumes (**SDE**, **ML**, **Data Engineer**), practice a live spoken technical interview with real-time captions and audio visualization, and review a scored evaluation report with downloadable Markdown/JSON transcripts.

---

## Key Features

- **Conversational Voice Technical Interviews**:
  - Browser-native **Web Speech API** (`SpeechRecognition` + `speechSynthesis`) with automatic echo-prevention turn-taking and a 1.8-second silence auto-commit timer.
  - Real-time frequency bar audio visualizer (`UserCallTile`), live closed captions (`LiveCaptionsStrip`), replayable questions, and a fallback in-call text chat drawer (`InCallChatDrawer`) for browsers without speech recognition.
  - Resilient AI response pipeline using Google Gemini (`gemini-2.5-flash` with `2.0-flash` / `1.5-flash` / `1.5-pro` fallbacks) and a deterministic local NLU fallback (`dialog.manager.ts`) that classifies audio checks, repeat requests, corrections, and wrap-ups without repeating prior questions.
- **Multi-Role Candidate Profile (`/profile`)**:
  - Top-level **Personal & Contact Information** (Full Legal Name, Email, Phone Number, LinkedIn URL, GitHub URL, Portfolio URL, Professional Summary).
  - Role tabs for **SDE Resume**, **ML Resume**, and **Data Engineer Resume**—candidates can upload 1, 2, or all 3 resumes.
  - Uploading a PDF resume extracts and reveals editable **Education** (`school`, `degree`, `major`, `startYear`, `endYear`, `gpa`), **Work Experience** (`company`, `role`, `startYear`, `endYear`, `city`, `country`, `description`), **Projects** (`name`, `startYear`, `endYear`, `description`, `techStack`), **Skills**, and **Achievements**.
- **Resume Parsing & Profile Enrichment (`/ai-interview`)**:
  - Extracts PDF text via `pdf-parse` (with PDF content-stream fallback) and enriches candidate context concurrently from public **GitHub**, **LeetCode**, and **Codeforces** profiles.
- **Automated Evaluation & Export (`/result/:interviewId`)**:
  - Scores completed interviews (`0–10`) with evaluator summary, strengths, improvement areas, deduplicated transcript log, one-click clipboard copy, and `.md` / `.json` export.
- **Authentication & Theme Support**:
  - Protected routes powered by **Clerk** (`@clerk/react`) and persistent light/dark theme switching.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, React Router v8, Tailwind CSS v4, Radix UI, Lucide Icons, Axios, Sonner, Clerk (`@clerk/react`) |
| **Speech & Audio** | Browser Web Speech API (`SpeechRecognition`, `speechSynthesis`), Web Audio API (`AnalyserNode`) |
| **Backend** | Bun (`1.2.21`), Express 5, TypeScript, Zod, Multer, `pdf-parse`, `@google/generative-ai` |
| **Database & ORM** | PostgreSQL (Neon / local Postgres), Prisma 7 (`@prisma/adapter-pg`) |
| **Monorepo & CI** | Bun workspaces, Turborepo, GitHub Actions |

---

## Architecture Overview

```mermaid
flowchart LR
  User["Candidate Browser (React 19 + Clerk + Web Speech API)"]
  Proxy["Vercel Edge Rewrites (vercel.json)"]
  API["Express 5 Backend (apps/backend/app.ts)"]
  Gemini["Google Gemini API (2.5 / 2.0 / 1.5)"]
  Fallback["Local NLU & Heuristic Fallbacks"]
  DB[("PostgreSQL via Prisma")]
  Ext["GitHub / LeetCode / Codeforces APIs"]

  User -->|"HTTPS / REST JSON & Multipart PDF"| Proxy --> API
  User -.->|"Local dev (localhost:3001)"| API
  API --> Gemini
  API --> Fallback
  API --> DB
  API --> Ext
```

For full module details, database ER diagrams, and voice sequence diagrams, see [docs/architecture.md](docs/architecture.md).

---

## Application Workflow

1. **Authenticate**: Sign in or sign up via Clerk (`/sign-in`, `/sign-up`).
2. **Build Profile (`/profile`)**: Fill in Personal & Contact Information and optionally upload role-specific PDF resumes under **SDE Resume**, **ML Resume**, or **Data Engineer Resume** to auto-populate Education, Work Experience, Projects, Skills, and Achievements.
3. **Start Interview (`/ai-interview` → `/ai-interview/:role` → `/ai-interview/:role/check`)**: Choose **SDE Interview**, **ML Interview**, or **Data Engineer Interview**. Review/edit your pre-filled profile (or upload a PDF resume), then complete the quick Microphone/Speaker audio check and select your target role, length (`15` / `30` / `45` min), and interviewer style (`Friendly` / `Realistic` / `Tough`) before joining.
4. **Live Interview (`/interview/:interviewId`)**: The AI interviewer delivers a personalized greeting over TTS; the candidate speaks via microphone (or types in the fallback chat drawer) across multi-turn follow-up questions.
5. **Evaluation Report & History (`/result/:interviewId`, `/ai-interview/history`)**: End the call to compute and inspect the score, strengths, improvement areas, and exportable `.md` / `.json` transcript, or browse all past interviews (with role, date & time, scores, feedback, and transcripts) from **Interview History**.

---

## Demo & UI Walkthrough
## Demo & Screenshots Walkthrough

| Route | View |
| :--- | :--- |
| `/` | Signed-out landing page (`Landing.tsx`) or signed-in toolkit hub (`Home.tsx`) |
| `/profile` | Personal & Contact Information + `SDE Resume` / `ML Resume` / `Data Engineer Resume` tabs |
| `/ai-interview` | Drag-and-drop PDF resume upload with backend health check & URL settings modal |
| `/interview/:interviewId` | 2-tile AI & Candidate voice call interface, live captions strip, call controls, and text drawer |
| `/result/:interviewId` | Scored evaluation dashboard with strengths, improvements, transcript log, and `.md`/`.json` export |
### Interactive Walkthrough

> **Note**: Add live deployment links or screenshots in this section once your Vercel/Render URLs are published.
![AI Technical Interviewer Walkthrough](docs/assets/demo-walkthrough.gif)

### Screen-by-Screen Tour

| Step | Screen | Preview |
| :--- | :--- | :--- |
| **1. Landing (`/`)** | Value proposition, AI Career Toolkit overview, and Clerk sign-in / sign-up entry points | ![Landing Page](docs/assets/01-landing.png) |
| **2. Home Hub (`/`)** | Signed-in toolkit cards and quick access to the Candidate Profile | ![Home Hub](docs/assets/02-home-hub.png) |
| **3. Multi-Role Profile (`/profile`)** | Personal & Contact Information above clean underline tabs (`SDE Resume`, `ML Resume`, `Data Engineer Resume`) with auto-extracted Education, Work Experience, Projects, Skills & Achievements | ![Candidate Profile](docs/assets/03-profile-page.png) |
| **4. Resume Setup (`/ai-interview`)** | Drag-and-drop PDF upload with backend health check and runtime API URL settings modal | ![Resume Upload](docs/assets/04-resume-upload.png) |
| **5. Live Voice Call (`/interview/:id`)** | 2-tile AI & Candidate voice call room with real-time Web Audio visualizer, live closed captions, mute/replay controls, and fallback text chat drawer | ![Live Interview](docs/assets/05-live-interview.png) |
| **6. Evaluation Report (`/result/:id`)** | Scored evaluation (`0–10`), strengths, growth areas, deduplicated transcript, clipboard copy, and `.md` / `.json` export | ![Evaluation Report](docs/assets/06-evaluation-report.png) |

---

## Prerequisites

- [Bun](https://bun.sh/) `>= 1.2.21`
- PostgreSQL database (local PostgreSQL instance or hosted [Neon](https://neon.tech) / [Supabase](https://supabase.com))
- Google Gemini API key from [Google AI Studio](https://aistudio.google.com/) *(optional for heuristic/offline testing; required for live LLM responses)*
- [Clerk](https://clerk.com/) application publishable key (`BUN_PUBLIC_CLERK_PUBLISHABLE_KEY`)
- Chrome, Edge, or Safari (required for Web Speech API voice recognition; text chat fallback works in all modern browsers)

---

## Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/ParasRana123/ai_interviewer.git
   cd ai_interviewer
   ```

2. **Install workspace dependencies**:
   ```bash
   bun install
   ```

3. **Generate the Prisma client and sync the database schema**:
   ```bash
   cd apps/backend
   bun x prisma generate
   bun x prisma db push
   cd ../..
   ```

---

## Environment Variables

Reference templates are provided in [`.env.example`](.env.example), [`apps/backend/.env.example`](apps/backend/.env.example), and [`apps/frontend/.env.example`](apps/frontend/.env.example).

### Backend (`apps/backend/.env`)

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string used by Prisma (`@prisma/adapter-pg`) |
| `GEMINI_API_KEY` | Recommended | `""` | Google Gemini API key; if omitted, local heuristic/NLU fallbacks handle parsing & turns |
| `PORT` | No | `3001` | HTTP listen port |
| `FRONTEND_URL` | No | — | Deployed frontend origin added to CORS allowlist |
| `CORS_ORIGIN` | No | — | Comma-separated origins (or `*` to allow any origin) |
| `AUTH_REQUIRED` | No | `false` (unless Clerk secret/JWKS configured) | Enforce Clerk Bearer JWT verification (`401`/`403`) on API routes |
| `CLERK_PUBLISHABLE_KEY` | Recommended | — | Used to derive Clerk JWKS URL (`https://<domain>/.well-known/jwks.json`) for JWT verification |
| `CLERK_JWKS_URL` | No | Derived | Explicit Clerk JWKS endpoint override (or use `CLERK_JWT_KEY` PEM) |
| `CLERK_SECRET_KEY` | No | — | Optional Clerk backend secret for API JWKS lookup & strict auth enforcement |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |

### Frontend (`apps/frontend/.env`)

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `BUN_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | — | Clerk publishable key (never put Clerk secret keys in frontend env) |
| `VITE_BACKEND_URL` | No | `http://localhost:3001` (local) | Target backend API base URL (also configurable at runtime via the UI settings modal) |

---

## Local Development

Run both servers in separate terminals (or via `bun dev` with Turborepo):

**Backend (`http://localhost:3001`)**:
```bash
cd apps/backend
bun run dev
```

**Frontend (`http://localhost:3000`)**:
```bash
cd apps/frontend
bun run dev
```

---

## Testing & Verification

```bash
# Backend unit & HTTP integration tests (works offline without external DB/Gemini keys)
cd apps/backend
bun run check-types
bun test

# Frontend TypeScript check & production bundle
cd ../frontend
bun run check-types
bun run build

# Shared UI package check
cd ../../packages/ui
bun run check-types
bun run lint
```

---

## Deployment

- **Backend**: Configured for [Render](https://render.com) via [`render.yaml`](render.yaml) or container deployment via [`apps/backend/Dockerfile`](apps/backend/Dockerfile).
- **Frontend**: Configured for [Vercel](https://vercel.com) via [`vercel.json`](vercel.json) (`bun run build.ts`, output `apps/frontend/dist`, with `/api/v1/*` proxy rewrites).

See [`DEPLOYMENT.md`](DEPLOYMENT.md) for the complete step-by-step cloud setup and troubleshooting guide.

---

## API Overview

All routes are mounted under `/api/v1`, `/api`, and `/` for proxy compatibility:

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health check and uptime |
| `POST` | `/api/v1/upload-resume` | Upload PDF (`resume`), parse & enrich coding profiles, create `Interview` |
| `POST` | `/api/v1/interview/parse-preview` | Parse PDF (`resume`) + `role` into preview JSON without saving to `/profile` |
| `POST` | `/api/v1/interview/create-from-profile` | Create a role-tailored `Interview` session from reviewed/edited profile JSON |
| `POST` | `/api/v1/interview/start/:interviewId` | Generate opening AI greeting and transition session to `INPROGRESS` |
| `POST` | `/api/v1/interview/respond/:interviewId` | Submit candidate answer (`{ message }`) and receive next interview turn |
| `GET` | `/api/v1/interview/details/:interviewId` | Fetch interview metadata and conversation history |
| `GET` | `/api/v1/interview/history/:userId` | List all past interviews for a user (role, date/time, score, feedback summary, message count) |
| `GET` | `/api/v1/result/:interviewId` | Compute/return evaluation score, feedback, strengths, improvements, role metadata, and transcript |
| `GET` | `/api/v1/profile/:userId` | Fetch all saved role profiles (`SDE`, `ML`, `DATA_ENGINEER`) for a user |
| `PUT` | `/api/v1/profile` | Create or update a role-specific candidate profile |
| `DELETE` | `/api/v1/profile/:userId/:role` | Delete an optional role profile |
| `POST` | `/api/v1/profile/upload-resume` | Upload PDF (`resume`) + `role` to extract and save role profile fields |

---

## Project Structure

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/
│   ├── workflows/ci.yml
│   └── PULL_REQUEST_TEMPLATE.md
├── apps/
│   ├── backend/
│   │   ├── middleware/          # Auth (Clerk RS256 JWT), rate limiter & PDF upload validation
│   │   ├── prisma/              # Prisma schema, pg adapter, SQL migrations
│   │   ├── prompts/             # Structured Gemini resume parsing prompt
│   │   ├── routes/              # resume.ts & profile.ts Express routers
│   │   ├── services/            # LLM, PDF, interview, dialog manager, profile, coding stats
│   │   ├── tests/               # Unit & HTTP API integration tests
│   │   ├── utils/               # URL/handle extractor
│   │   ├── app.ts               # Express app factory (CORS, headers, routes)
│   │   ├── index.ts             # Server entry point & graceful shutdown
│   │   └── result.ts            # Interview transcript evaluator
│   └── frontend/
│       └── src/
│           ├── components/      # Home, Landing, Profile, InterviewRoleSelect, RoleInterviewSetup, Interview, Result, Call UI
│           └── lib/             # API client, config, Clerk helper, theme, Web Speech hooks
├── docs/
│   ├── assets/                  # Captured screenshots & animated walkthrough GIF
│   └── architecture.md          # Architecture, ER diagram, voice sequence & trade-offs
├── packages/
│   ├── eslint-config/
│   ├── typescript-config/
│   └── ui/
├── CHANGELOG.md
├── CONTRIBUTING.md
├── DEPLOYMENT.md
├── LICENSE
├── SECURITY.md
└── README.md
```

---

## Roadmap

- Implement the **Roast My Resume** and **Improve My Resume** tools currently marked as *Coming soon* in `Home.tsx` and `Navbar.tsx`.
- Support distributed rate limiting (e.g., Redis store) for multi-instance backend deployments.

---

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) before opening an issue or pull request.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
