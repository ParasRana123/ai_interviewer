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
3. **Start Interview (`/ai-interview`)**: Upload a PDF resume; the backend parses it, fetches public coding stats, creates an `Interview` record, and navigates to `/interview/:interviewId`.
4. **Live Interview (`/interview/:interviewId`)**: The AI interviewer delivers a personalized greeting over TTS; the candidate speaks via microphone (or types in the fallback chat drawer) across multi-turn follow-up questions.
5. **Evaluation Report (`/result/:interviewId`)**: End the call to compute and inspect the score, strengths, improvement areas, and exportable `.md` / `.json` transcript.

---

## Demo & UI Walkthrough

| Route | View |
| :--- | :--- |
| `/` | Signed-out landing page (`Landing.tsx`) or signed-in toolkit hub (`Home.tsx`) |
| `/profile` | Personal & Contact Information + `SDE Resume` / `ML Resume` / `Data Engineer Resume` tabs |
| `/ai-interview` | Drag-and-drop PDF resume upload with backend health check & URL settings modal |
| `/interview/:interviewId` | 2-tile AI & Candidate voice call interface, live captions strip, call controls, and text drawer |
| `/result/:interviewId` | Scored evaluation dashboard with strengths, improvements, transcript log, and `.md`/`.json` export |

> **Note**: Add live deployment links or screenshots in this section once your Vercel/Render URLs are published.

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
| `POST` | `/api/v1/interview/start/:interviewId` | Generate opening AI greeting and transition session to `INPROGRESS` |
| `POST` | `/api/v1/interview/respond/:interviewId` | Submit candidate answer (`{ message }`) and receive next interview turn |
| `GET` | `/api/v1/interview/details/:interviewId` | Fetch interview metadata and conversation history |
| `GET` | `/api/v1/result/:interviewId` | Compute/return evaluation score, feedback, strengths, improvements, and transcript |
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
│   │   ├── middleware/          # Rate limiter & shared PDF upload validation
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
│           ├── components/      # Home, Landing, Profile, Form, Interview, Result, Call UI
│           └── lib/             # API client, config, Clerk helper, theme, Web Speech hooks
├── docs/
│   └── architecture.md          # Architecture, ER diagram, voice sequence & trade-offs
├── packages/
│   ├── eslint-config/
│   ├── typescript-config/
│   └── ui/
├── CHANGELOG.md
├── CONTRIBUTING.md
├── DEPLOYMENT.md
├── SECURITY.md
└── README.md
```

---

## Roadmap

- Verify Clerk session JWTs on backend `/profile/*` and `/interview/*` endpoints (`CLERK_SECRET_KEY`).
- Allow starting an AI Interview directly from a saved **SDE / ML / Data Engineer** profile without re-uploading a PDF.
- Implement the **Roast My Resume** and **Improve My Resume** tools currently marked as *Coming soon* in `Home.tsx` and `Navbar.tsx`.
- Support distributed rate limiting (e.g., Redis store) for multi-instance backend deployments.

---

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) before opening an issue or pull request.

---

## License

No root `LICENSE` file is currently defined in this repository (note that `packages/typescript-config/package.json` specifies `MIT`). Please check with the repository owner before redistributing or deploying commercially.
