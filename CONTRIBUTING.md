# Contributing to AI Technical Interviewer

Thank you for your interest in contributing to **AI Technical Interviewer**.

## Getting Started

1. **Fork and clone** the repository:
   ```bash
   git clone https://github.com/ParasRana123/ai_interviewer.git
   cd ai_interviewer
   ```
2. **Install dependencies** using Bun (`>= 1.2.21`):
   ```bash
   bun install
   ```
3. **Configure environment variables**:
   - Copy `apps/backend/.env.example` to `apps/backend/.env`
   - Copy `apps/frontend/.env.example` to `apps/frontend/.env`
4. **Generate Prisma client** and push schema to your local or cloud PostgreSQL database:
   ```bash
   cd apps/backend
   bun x prisma generate
   bun x prisma db push
   cd ../..
   ```

## Development Workflow

- Create a focused branch from `main` (e.g., `feat/profile-export` or `fix/stt-silence-timer`).
- Keep changes modular and preserve existing behavior unless intentionally changing a feature.
- Never commit `.env` files, API keys, or database credentials.

## Verification Before Opening a Pull Request

Run all checks locally before submitting a PR:

```bash
# Backend typecheck and tests
cd apps/backend
bun run check-types
bun test

# Frontend typecheck and production build
cd ../frontend
bun run check-types
bun run build
```

## Commit & Pull Request Guidelines

- Use clear, descriptive commit messages (e.g., `feat(profile): ...`, `fix(security): ...`, `test(backend): ...`, `docs(readme): ...`).
- Keep pull requests focused on a single concern and include testing details in the PR template.
