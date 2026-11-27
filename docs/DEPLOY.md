# Deploy checklist (Phase 1)

Replace `<ref>` with the Supabase project ref and `portal.aaltoformulateam.fi` with the real domain if it differs.

## 1. Database (once per Supabase project)

```powershell
pnpm exec supabase login
pnpm db:link --project-ref <ref>
pnpm exec supabase db push --remote --include-seed   # first time; later: pnpm db:push
pnpm db:types                                         # then commit src/lib/database.types.ts
```

## 2. Google Cloud (team project)

OAuth consent screen: **Internal**. OAuth client (Web application):

- Authorized JavaScript origins: `http://localhost:3000`, `https://portal.aaltoformulateam.fi`
- Authorized redirect URI: `https://<ref>.supabase.co/auth/v1/callback`

## 3. Supabase dashboard

- **Authentication → Sign In / Providers**
  - Google: enabled, paste client ID and secret.
  - Email: disabled (Google only).
- **Authentication → Hooks → Before User Created**: Postgres, schema `public`, function `hook_before_user_created`.
  Without this, non-team accounts can still be *created* (they get no data access because of RLS, but enable it).
- **Authentication → URL Configuration**
  - Site URL: `https://portal.aaltoformulateam.fi`
  - Redirect URLs:
    - `http://localhost:3000/auth/callback`
    - `https://portal.aaltoformulateam.fi/auth/callback`
    - `https://*-<vercel-team-slug>.vercel.app/auth/callback` (preview deployments, optional)
- **First admin**, after signing in once, in the SQL editor:
  ```sql
  insert into public.person_permissions (person_id, permission)
  select id, 'admin' from public.people where email = '<your team email>';
  ```

## 4. Vercel

- Import the GitHub repo. Framework: Next.js. Install command: `pnpm install` (auto-detected from `pnpm-lock.yaml`). Node.js 24.
- Environment variables (Production, Preview, Development):

| Variable | Value | Phase |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` | 1 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API Keys → publishable/anon key | 1 |
| `ALLOWED_EMAIL_DOMAIN` | `aaltoformulateam.fi` (documentation only; the domain is enforced in SQL) | 1 |
| `SUPABASE_SERVICE_ROLE_KEY` | not needed yet | 2 |
| `GOOGLE_SERVICE_ACCOUNT_JSON`, `GOOGLE_IMPERSONATE_ADMIN` | not needed yet | 2 |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | not needed yet | 2 |
| `CRON_SECRET` | not needed yet | 2 |

- **Domains**: add `portal.aaltoformulateam.fi`, then create the DNS record Vercel shows
  (CNAME `portal` → `cname.vercel-dns.com`, or the project-specific value) at the domain's DNS provider.

## 5. Smoke test

1. Open the site signed out: you are redirected to `/login`.
2. Sign in with a team account: you land on the dashboard; `/org` shows the tree.
3. Try a personal Gmail account: sign-in is rejected with the domain message.
4. As admin: create a unit and position in `/admin/units`, assign someone in `/admin/people`.

Later (SPEC §11): create a separate Supabase project for production and repeat steps 1–3 for it.
