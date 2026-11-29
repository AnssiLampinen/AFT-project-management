# CLAUDE.md — AFT Portal

Internal team management platform for Aalto Formula Team ry (Formula Student, ~100 members). Full product and technical spec: `docs/SPEC.md`. Read it before starting any feature.

## Stack
- Next.js (App Router) + TypeScript (strict), React Server Components, server actions
- Tailwind CSS + shadcn/ui. Brand red `#a40d26`, deep red `#830b1f`. Light + dark mode. Mobile-first.
- Supabase: Postgres, Auth (Google), RLS on every table
- pnpm. Hosting on Vercel.
- `googleapis` with a service account (domain-wide delegation) for Drive/Directory/Gmail
- Web Push (VAPID) + PWA service worker for notifications
- zod for validating every server action input
- Vitest (unit), Playwright (critical flows)

## Commands
- `pnpm dev` — dev server at http://localhost:3000
- `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test`
- `pnpm db:push` — apply migrations to the linked hosted Supabase project (`supabase db push --remote`)
- `pnpm db:types` — regenerate `src/lib/database.types.ts` (`supabase gen types --lang=typescript --remote`)

## Environment
- Maintainer develops on **Windows**. Scripts must work in PowerShell (no bash-only syntax in package.json scripts; use cross-platform tools).
- **No Docker** on the dev machine. Do not use `supabase start` / local Supabase. Develop against a hosted Supabase dev project; migrations live in `supabase/migrations` and are pushed with the CLI.
- Secrets only in `.env.local` (gitignored) and Vercel env vars. Never commit keys. Keep `.env.example` up to date.
- **The repo is public.** Never commit real member data, partner/company data, contract values or real email addresses (except contact@aaltoformulateam.fi). Seed files use placeholder names only; real data is entered through the app.

## Rules
- **Security lives in the database.** Every table has RLS. Access checks use helper functions (`is_member()`, `has_permission(p)`), never only UI checks. The service role key is used only in server code for jobs that truly need it (cron, Google sync).
- **Only `@aaltoformulateam.fi` accounts** may sign in. Enforced by the Supabase "before user created" auth hook and `is_member()`. Never weaken this.
- **Privacy by default.** Only name, email, photo and positions are visible to other members. Optional contact fields have per-field visibility, default `only_me`. Respect it in queries/views.
- **Files stay in Google Drive.** Store links, not files. Do not add file uploads.
- Every schema change is a new SQL migration file. Never edit an applied migration. Regenerate types after each migration.
- Positions are separate from people. A person can hold several assignments (`primary` / `secondary`); ended assignments are kept as experience, never deleted.
- Tasks support multiple assignees. The task list view is the default; kanban, timeline and calendar are alternative views.
- **UI work follows the Vercel web design guidelines skill** (`web-design-guidelines`). Use it when building pages/components and review new UI against it before finishing a step.
- Wording: "partner/partnership", never "sponsor".
- Keep dependencies minimal; ask before adding a heavy library.
- Small, focused commits. Run `pnpm typecheck && pnpm lint && pnpm test` before committing.

## Structure (target)
```
src/app/            routes (see docs/SPEC.md §8)
src/components/     UI components (shadcn in components/ui)
src/lib/            supabase clients, google client, push, auth helpers, zod schemas
src/lib/database.types.ts   generated, do not edit
supabase/migrations/        SQL migrations
supabase/seed.sql           dev seed data
public/sw.js, public/manifest.webmanifest
```

## Current phase
Phases 1–4 are built (2: tasks, parts, inventory, notifications/push; 3: onboarding templates and checklists, real template contents still to be written by the team; 4: partner management — wall, pipeline, not-contacted list, contracts with in-kind items, obligations, interaction log, reminders, season report; parts have unit prices and candidate suppliers). Later, needing the Google service account: Gmail on partner pages (own mailbox only), contract uploads to Drive (reword the "no file uploads" rule first), Drive link names. Pending: first Vercel deploy, then check that a non-team Google account is rejected in production and push works on phones. Update this line when a phase is finished.
