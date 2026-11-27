# AFT Portal

Internal team management platform for Aalto Formula Team ry. Spec: [`docs/SPEC.md`](docs/SPEC.md). Contributor rules: [`CLAUDE.md`](CLAUDE.md).

## Setup

Requirements: Node.js 22.12+ or 24 LTS, pnpm (`npm i -g pnpm`). No Docker needed: development runs against a hosted Supabase project.

```powershell
pnpm install
Copy-Item .env.example .env.local   # then fill in values
pnpm dev                            # http://localhost:3000
```

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | Dev server |
| `pnpm build` | Production build |
| `pnpm typecheck` | Generate route types and run `tsc` |
| `pnpm lint` | ESLint |
| `pnpm test` | Vitest unit tests |
| `pnpm test:e2e` | Playwright (first run: `pnpm exec playwright install chromium`) |
| `pnpm db:link` | Link the hosted Supabase project (`supabase link`) |
| `pnpm db:push` | Apply `supabase/migrations` to the linked project |
| `pnpm db:types` | Regenerate `src/lib/database.types.ts` |
| `pnpm db:new <name>` | Create a new empty migration file |
