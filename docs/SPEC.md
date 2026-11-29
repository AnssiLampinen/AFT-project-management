# AFT Portal — Product & Technical Spec

Internal team management platform for **Aalto Formula Team ry** (Formula Student team at Aalto University, ~100 members, 35–40 actively designing the car).

Status: phases 1–3 built. Phase 4 (partner management) designed 2026-11 (see §7 "Partners"); building next.

---

## 1. Goals

Replace the current mix of Google Sheets and Docs used for tracking tasks and progress with one place where every member can see:

- who does what (org tree, open positions)
- who to contact (member directory)
- what needs doing and by when (tasks, milestones, timeline)
- what parts the car needs and where they come from (parts requests, linked to partners)
- what new members should do first (onboarding checklists)

Non-goals for now: recruitment / applications (handled in Google Forms), alumni records, public pages, storing files (Google Drive does that).

## 2. Users and access

- **Every team member** uses the portal. Nobody outside the team sees anything.
- Sign-in only with **Google accounts on `@aaltoformulateam.fi`**. All other domains are rejected.
- **Admins** (initially Anssi) grant permissions. Permissions are capabilities given to individual people, mostly board members:

| Permission | Allows |
|---|---|
| `admin` | everything, including granting permissions |
| `manage_org` | edit units, positions and assignments |
| `manage_tasks` | edit/delete any task and milestone (members can always edit tasks they created or are assigned to) |
| `manage_parts` | edit any part request, change sourcing status |
| `manage_partners` | create/edit companies, assign owners (phase 4) |
| `manage_onboarding` | edit onboarding templates, assign checklists |

Permissions are granted per person, not tied to positions, so the admin can give any one to anyone.

## 3. Privacy (GDPR)

- Only a member's **name, email, photo and positions** are visible to other members by default.
- Members may add optional contact fields (phone, Telegram handle, LinkedIn, etc.), each with its own visibility: `only_me`, `board`, `all_members`. Default for new fields: `only_me`.
- Enforce visibility in the database (RLS / views), not only in the UI.
- Members can delete their optional data at any time. Admins can remove a member completely.
- Add a short privacy notice page (what is stored, why, who sees it, contact `contact@aaltoformulateam.fi`).

## 4. Tech stack

| Area | Choice | Notes |
|---|---|---|
| Framework | Next.js (App Router), TypeScript, React Server Components + server actions | Same family as the team website, familiar to maintainer |
| Package manager | pnpm | |
| UI | Tailwind CSS + shadcn/ui | Brand red `#a40d26`, deep red `#830b1f`; light + dark mode |
| Database | Supabase Postgres | Free tier (500 MB) is plenty; files live in Drive |
| Auth | Supabase Auth, Google provider | Domain-locked, see §5 |
| Migrations | SQL migrations in `supabase/migrations`, applied with Supabase CLI to a **hosted** dev project | Maintainer has no working Docker on Windows, so no local Supabase stack |
| Types | `supabase gen types typescript` into `src/lib/database.types.ts` | |
| Validation | zod | All server action inputs |
| Google APIs | `googleapis` with a **service account + domain-wide delegation** | Drive metadata, Workspace directory, later Gmail |
| Push | Web Push (VAPID) via `web-push`, service worker, installable PWA | |
| Scheduled jobs | Vercel Cron (daily on Hobby) for due-date reminders | |
| Hosting | Vercel (Hobby to start) | Domain e.g. `portal.aaltoformulateam.fi` |
| Tests | Vitest for logic, Playwright for a few critical flows | |

Keep dependencies minimal. Prefer server components and server actions over client-side data fetching and API routes.

## 5. Authentication

1. Google OAuth client is created in the team's Google Cloud project with the consent screen set to **Internal** (only `aaltoformulateam.fi` users can consent; no Google verification needed, even for sensitive scopes later).
2. Pass `hd=aaltoformulateam.fi` on the sign-in request (UX only, not security).
3. Enforce the domain server-side:
   - Supabase **"before user created" auth hook** (Postgres function) rejects any email not ending in `@aaltoformulateam.fi`.
   - RLS helper `public.is_member()` returns true only if `auth.jwt() ->> 'email'` ends in `@aaltoformulateam.fi` **and** a non-removed `people` row exists for that user.
4. On first sign-in, create the `people` row from the Google profile (name, email, avatar).
5. Next.js middleware redirects unauthenticated users to `/login`.

## 6. Google integration

- **Service account with domain-wide delegation**, set up once by the Workspace admin. Scopes added only when a phase needs them:
  - Phase 1: `admin.directory.user.readonly` (optional: import members/photos from Workspace directory)
  - Phase 2: `drive.metadata.readonly` (resolve pasted Drive links to file name/icon)
  - Phase 4 (later step): `gmail.readonly` (partner email threads; each member sees only their own mailbox)
- Files are never uploaded to the portal. Tasks, parts, milestones and companies hold **links to Drive files/folders**. The UI shows the file name and icon by resolving the link.
- All subteams already have access to the whole shared Drive, so the portal does **not** manage Drive permissions.
- Service account key stored as a Vercel env var (`GOOGLE_SERVICE_ACCOUNT_JSON`), never committed.

## 7. Data model

All tables have `id uuid pk default gen_random_uuid()`, `created_at`, `updated_at`. RLS on every table; default policy: readable by `is_member()`, writable per permission rules.

### People & org

**people** — one per member
- `user_id` (fk auth.users, unique), `email` (unique), `full_name`, `display_name`, `avatar_url`
- `bio` (text, optional), `joined_on` (date, optional)
- `removed_at` (timestamptz, null = active)

**person_contact_fields** — optional contact info
- `person_id`, `kind` (`phone` | `telegram` | `linkedin` | `other`), `label`, `value`
- `visibility` (`only_me` | `board` | `all_members`, default `only_me`)

**person_permissions**
- `person_id`, `permission` (enum from §2), `granted_by`, unique (person_id, permission)

**units** — board, subteams and sub-subteams as a tree
- `name`, `slug`, `kind` (`board` | `team` | `subteam` | `group`), `parent_id` (self fk, null for top level), `description`, `sort_order`, `color`

**positions** — a role inside a unit; may be empty
- `unit_id`, `title` (e.g. "Electrical Manager", "Battery Engineer"), `description`, `is_lead` (bool), `sort_order`
- `max_holders` (int, null = unlimited; e.g. 1 for leads)
- No automatic default position. For people without a specific role, org managers add a "<Team> Member" position (no holder limit, appended at the end of the team) with one click: "Add “<Team> Member”" on Admin > Units & Positions or in the org tree's card menu.

**assignments** — a person holding a position
- `person_id`, `position_id`
- `kind`: `primary` | `secondary`
  - **primary** = the member's home in the team. Usually exactly one; multiple allowed but rare.
  - **secondary** = temporary help elsewhere, e.g. home is Systems, currently helping Battery.
- `started_on`, `ended_on` (null = current)
- Ending a secondary assignment keeps the row; ended assignments show on the profile as **experience** ("Battery team, Jan–Mar 2027").
- Constraint: warn (UI) if a person has zero current primary assignments.

Derived views:
- **Org tree**: units → positions → current holders. Positions with no current holder render as **Open** (visually distinct, filterable "Open positions" list).
- **Profile**: current primary positions, current secondary positions, experience (ended assignments).

**unit_partner_owners** — which partnerships person handles parts sourcing for a unit
- `unit_id`, `person_id`. Used to route new part requests (§7 Parts).

### Tasks

**milestones** — bigger goals / projects (e.g. "Design freeze", "Chassis manufacturing")
- `title`, `description`, `unit_id` (nullable = team-wide), `start_date`, `due_date`, `status` (`planned` | `active` | `done` | `cancelled`), `owner_id`

**tasks**
- `title`, `description` (markdown), `unit_id`, `milestone_id` (nullable), `parent_task_id` (nullable, for subtasks)
- `status`: `todo` | `in_progress` | `blocked` | `review` | `done` | `cancelled`
- `priority`: `low` | `normal` | `high` | `urgent`
- `start_date`, `due_date` (both nullable; both set = shown on timeline)
- `progress` (0–100, nullable). If the task has subtasks and `progress` is null, show progress derived from subtasks done / total.
- `created_by`

**task_assignees** — many-to-many: `task_id`, `person_id`

**task_dependencies** — `task_id`, `depends_on_task_id` (shown on timeline; no auto-scheduling)

**task_comments** — `task_id`, `author_id`, `body` (markdown), `edited_at`

**task_links** — Drive or other links: `task_id`, `url`, `title` (resolved from Drive when possible), `mime_type`

**Hours and budget** (for looking back at what time and money went where)
- `tasks.estimated_hours`.
- **task_cost_items**: other costs besides linked part requests (`name`, `quantity`, `estimated_unit_price_eur`, `actual_unit_price_eur`, generated totals, `notes`). Task editors change them; all members read.
- **time_entries**: `task_id`, `person_id`, `worked_on`, `hours` (0–24), `note`. Any member logs, edits and deletes their own hours on any task. Who worked when is private: members see only their own entries; task managers (and admins) see, log, edit and delete everyone's. Everyone sees the cumulative hours (`task_hours()`, totals only).
- The task page shows estimated vs actual hours and cost and the cost list; task managers also see hours per person and the full time log. Cost includes linked parts (paid price; nothing for in-kind parts; cancelled parts excluded). Parent tasks also show totals with all subtasks (`task_subtree_ids()`), counting a part linked to several of them once.

**task_parts** — many-to-many between tasks and part requests: `task_id`, `part_request_id`

**task_activity** — append-only log (status changes, assignee changes, etc.) for the task history panel.

### Parts

A part request is its own object: a "ticket" saying the team needs a certain part. The partnerships person responsible for that unit picks it up and looks for a partner (or purchase) to get it.

**part_requests**
- `name`, `description`/spec, `quantity`, `unit_id` (requesting team), `requested_by`
- `needed_by` (date), `estimated_unit_price_eur` (requester's estimate per unit)
- `status`: `requested` → `sourcing` → `secured` → `ordered` → `received` (+ `cancelled`)
- `sourcing_method`: `undecided` | `partner_in_kind` | `partner_discount` | `purchase` | `in_house`
- `handler_id` (partnerships person currently working on it; defaults to the unit's `unit_partner_owners` person)
- `company_id` (nullable; fk companies, phase 4 table but create it in phase 2 as a minimal stub: `name`, `website`)
- Sourcing prices per unit (handler / parts manager): `actual_unit_price_eur` (what one unit is really worth) and `paid_unit_price_eur` (what we paid; empty = 0 for partner in kind, full price otherwise)
- Generated totals: `estimated_total_eur`, `actual_total_eur`, `paid_total_eur`, and `partner_value_eur` = (actual − paid) × quantity when a company is set; this is what the partner gave and what partner reporting counts
- `expected_on` (estimated arrival, set by the handler or a parts manager, e.g. when marking it ordered). Lists show "Arrives …", turn red when overdue and amber when it lands after `needed_by`.
- links via `part_links` (Drive specs, CAD, datasheets, supplier pages)
- **part_suppliers**: candidate / alternative suppliers per part (`company_id`, `quoted_unit_price_eur`, `note`, `added_by`). Requester, handler and parts managers add or remove them; the handler or a parts manager makes one current (`company_id` on the part). The current supplier is always kept on the list by a trigger.

Views:
- **Parts board** (filter by unit, status, handler). Default for partnership people: "Requests waiting for me".
- On a task: list of needed parts with their status, so engineers see if a part is blocking them.
- On a company (phase 4): everything we are getting from that partner, with value.

### Inventory (added 2026-11, decided with Anssi)

Stock the team physically owns (parts, tools, materials), separate from part *requests*. A received part request can be added to inventory.

**inventory_items**
- `name`, `description`, `category` (text), `unit_id` (owning team, nullable = shared), `location` (text, e.g. "Workshop shelf B2")
- `quantity` (numeric, maintained from movements), `uom` (unit of measure, e.g. "pcs", "m"), `min_quantity` (nullable; below it the item shows as low)
- `part_request_id` (nullable, where it came from), `link_url` (Drive spec/datasheet), `created_by`

**inventory_movements** — append-only stock log; `quantity` on the item is updated from it
- `item_id`, `delta` (+/-), `reason` (`received` | `used` | `borrowed` | `returned` | `adjusted` | `lost`), `person_id`, `task_id` (nullable), `note`
- Who currently has borrowed items = sum of borrowed − returned per person.

Access: members read everything, add items and record movements; `manage_parts` (or the creator) edits/deletes items. Quantity can never go below zero.

Pages: `/inventory` (search, filter by unit/category, low stock), `/inventory/[id]` (details, movement history, quick use/borrow/return).

### Onboarding

**onboarding_templates** — `title`, `unit_id` (nullable = everyone), `position_id` (nullable)
**onboarding_template_items** — `template_id`, `title`, `description`, `link_url`, `sort_order`
**onboarding_checklists** — `person_id`, `template_id`, `assigned_by`, `completed_at`
**onboarding_checklist_items** — `checklist_id`, `template_item_id`, `done_at`

When someone gets their first primary assignment, the UI suggests assigning matching templates (team-wide + unit + position).

### Notifications

**push_subscriptions** — `person_id`, `endpoint`, `p256dh`, `auth`, `user_agent`, `last_used_at`
**notifications** — `person_id`, `type`, `title`, `body`, `url`, `read_at` (in-app inbox; push is sent for each new row if the person has subscriptions and the type is enabled)
**notification_preferences** — `person_id`, `type`, `push_enabled`, `in_app_enabled`

Notification types (phase 2): assigned to a task, comment on my task, task I'm on changes status, due tomorrow / overdue (daily cron), part request status change (requester), new part request in my unit (handler), position assigned to me.

### Partners (Phase 4, designed 2026-11 with Anssi)

Partnerships work: finding partners, keeping in touch, contracts per season, and the deliverables we owe partners. Wording is always "partner/partnership", never "sponsor".

**Who sees what**
- **All members** see each partner's name, website, logo, current tier and partnership owners (e.g. to know who to thank or whom to ask). Part requests keep showing the partner/supplier name.
- **Private partner data** (pipeline status, notes, follow-up date, contacts, contracts and values, interaction log) is visible only to:
  - members with `manage_partners`
  - the company's partnership owners (only for their own companies)
  - board members, meaning anyone holding a current position in a unit of kind `board` (read-only)
- **Editing:** `manage_partners`, or an owner for their own companies.
- **Obligations:** also visible to the person responsible for the obligation, even if they are outside the partnerships team, so e.g. a marketing member sees "recruiting post for X" assigned to them.
- **All of this lives in RLS** through a helper `can_see_company(company_id)`, plus `can_edit_company(company_id)`. Current tiers are exposed to all members through the security-definer function `partner_tiers(season)`, which never returns contract details.

**Seasons.** A season runs **September–August** and is labelled by its start year: `season_start_year = 2026` is "2026–27". Contracts belong to a season. A company's current tier comes from its signed contract for the current season. Tier history is kept.

**companies** (extends the Phase 2 stub; readable by all members)
- `name`, `website`, `logo_url` (https link, e.g. a Drive or website image; no uploads)
- `field` (industry, free text with suggestions from existing values), `about` (what they could help with), `created_by`
- Any member may add a company; it starts as `prospect` ("Not contacted"). Editing stays with `manage_parts` / partner editors.

**company_profiles** (private, 1:1 with companies)
- `status`: `prospect` | `contacted` | `negotiating` | `partner` | `former` | `declined` (`prospect` is shown as "Not contacted")
- `drive_folder_url`, `notes`
- `next_follow_up_on` (date; the owners get a reminder that day)

**company_owners** (readable by all members, written by `manage_partners`)
- `company_id`, `person_id`

**company_contacts** (private)
- `company_id`, `name`, `title`, `email`, `phone`, `notes`, `is_primary`

**contracts** (private)
- `company_id`, `season_start_year`, `tier` (`main` | `gold` | `silver` | `bronze` | `supporter`)
- `status`: `draft` | `sent` | `signed` | `ended` | `cancelled`
- `start_on`, `end_on`
- `cash_value_eur`, `in_kind_value_eur` (sum of the contract items when it has any, kept by a trigger; typed in otherwise)
- `drive_url` (contract document; Google Drive / Docs links only), `notes`
- Contract files live in the team's Google Drive and are linked by hand for now. Uploading from the app through the service account is a later step.

**contract_items** (private, like contracts) — what an in-kind partner gives
- `contract_id`, `name`, `unit_price_eur` (estimate), `quantity`, `total_eur` (generated: unit price × quantity), `notes`
- `inventory_item_id`: optional link to the inventory item it went into, set by partnership editors (link only; stock is recorded in inventory as usual). The contract item shows the linked item and its stock; the inventory item shows "In kind from <partner>" to all members via `inventory_item_partners(item_id)` (signed/ended contracts only, company name only, no prices).

**obligations** (private + responsible person) — what we owe the partner
- `contract_id`, `title` (e.g. "logo on car", "reveal invitation", "recruiting post"), `description`
- `due_on`, `status` (`todo` | `done` | `cancelled`)
- `responsible_id`, `done_at`
- The responsible person can mark it done.

**interactions** (private) — manual log
- `company_id`, `occurred_on`, `kind` (`email` | `call` | `meeting` | `other`), `summary`, `person_id` (who logged it)
- "Last contact" = latest interaction.

**Reminders** (daily cron, new notification types)
- `partner_follow_up`: to the owners on `next_follow_up_on`.
- `obligation_due`: to the responsible person 7 days before and on `due_on`.
- `contract_ending`: to the owners 60 days before `end_on` of a signed contract.
- Each goes out at most once per item per day, respecting notification preferences.

**Gmail (later, not in the first Phase 4 build).** Read-only threads with a company's contact emails. Privacy rule decided with Anssi: each member sees only threads from **their own** mailbox (the service account impersonates the viewer, never another person). Needs the `gmail.readonly` domain-wide delegation scope, added only when this is built.

**Pages**
- `/partners`
  - Members see the partner wall: current partners grouped by tier, with logo and owners.
  - The private group also gets the pipeline: a list and a status board, filters (status, owner, tier, season), "My companies" and "Needs follow-up".
- `/partners/[id]`
  - Header: name, logo, tier, owners.
  - Private part: status, notes, next follow-up, contacts, contracts by season with obligations, interaction log.
  - For everyone: the part requests with that company and their values.
- `/partners/uncontacted` ("Not Contacted", all members)
  - Companies with status `prospect`, grouped by field, with search and a field filter. Anyone can add one (name, field, website, what they could help with). Membership in the list comes from the security-definer `uncontacted_company_ids()`, which exposes no other pipeline data.
  - The default pipeline view ("Active") shows only contacted, negotiating and partner.
- Obligations and the season value report had their own pages (`/partners/obligations`, `/partners/report`); both were removed to keep the section simple and can come back from git history. Obligations are still kept on contracts and shown on Home to their owner.
- Pipeline board: always the columns Not contacted, Contacted, Negotiating, Partner (no column picker). The pipeline opens on My Companies.

**Build steps**
1. Schema, RLS, `partner_tiers()`, reminder function and cron hook.
2. `/partners` (wall and pipeline) and `/partners/[id]`: profile, owners, contacts, interaction log, parts.
3. Contracts and obligations, `/partners/obligations`, reminders.
4. `/partners/report`.

## 8. Pages (phases 1–3)

- `/login`
- `/` — dashboard: my tasks (due soon first), my part requests, my onboarding checklist, recent notifications
- `/org` — interactive org chart (units → positions → people), open positions highlighted; views: Chart (one team per row, opened by clicking leads), Tree (the chart with every team open at once: each lead's card above its team's cards, teams spread sideways; drag to move, wheel/pinch/buttons to zoom, Fit and Find Me; the member's own positions highlighted), List
- `/org/open` — all open positions
- `/people` — directory with search and filters (unit, position)
- `/people/[id]` — profile: positions (primary, secondary), experience, visible contact fields, tasks
- `/me` — edit own profile, contact fields and visibility, notification settings, enable push
- `/tasks` — views: **list (default)**, kanban, timeline (Gantt-style, using start/due dates and dependencies), calendar; filters: unit, milestone, assignee, status, "mine"
- `/tasks/[id]` — detail: assignees, dates, progress, subtasks, parts, links, comments, activity
- `/milestones`, `/milestones/[id]`
- `/parts`, `/parts/[id]`
- `/inventory`, `/inventory/[id]`
- `/onboarding` — my checklists
- `/admin` — everything that edits the portal's own setup: members, permissions, positions held and onboarding checklists per person (`/admin/people`), units and positions (`/admin/units`), the org chart with add/assign controls, and its Tree view (`/admin/org`, `?view=tree`): vacant cards have a + to assign people, and every card has a ⋯ menu (shown on hover or focus, always on touch) to assign, end a role (kept as experience), add a position, subteam or "<Team> Member" position, delete a position or delete a team with its positions (positions or teams with assignment history can't be deleted); onboarding templates and who is still onboarding (`/admin/onboarding`). Day-to-day work (tasks, parts, partners) stays in its own section. Tabs show by permission (`adminTabsFor`).
- `/privacy`

Responsive: everything must work on a phone (members will mostly check tasks on mobile).

**Navigation**
- Main nav (top bar on desktop, tab bar on phones): Home, Tasks, Inventory, Partners, Team. Admin is added on desktop for admins, org managers and onboarding managers.
- Section tabs under one header: Inventory (Items: parts, tools and other stock; Requests: anything the team needs, parts or otherwise, made with "Make a Request"); Team (People, Org, Open Positions, Onboarding; the guide sits under Onboarding); Partners (Overview, Not Contacted); Admin (People, Units & Positions, Org Chart, Onboarding; `/admin` opens the first allowed tab).
- **Portal onboarding**: `/guide` explains how the portal works, topic by topic. It is not a tab; it is a step ("Read the portal guide", link `/guide`) in the general onboarding template, and also linked from `/me`. Onboarding step links may be https:// links or portal paths (`/…`). Home shows a plain "Setup" card until push is on or the card is hidden (`portal_intro.dismissed_at`, own row only). No achievement-style steps or progress counters; the portal is a work tool.
- The avatar opens `/me`, which also holds notification settings, Admin (for phones) and Sign Out.
- Home shows what needs the member: owed obligations, open onboarding, parts waiting for them (handlers), my tasks.
- **Personal defaults**: every list opens on what concerns the member. Tasks: Mine (`mine=0` shows everyone). Parts: Waiting for Me for handlers, My Requests for others. Partners pipeline: My Companies. Inventory and People: the member's team (`unit=all` shows every team; `fetchMyTeamId`). Org chart: opened down to the member's unit (`open=` closes all).
- List pages: one filter row that shows "Active" when filters differ from the defaults and the result count. Detail pages keep a back link; add/edit forms are collapsed until opened.

## 9. Phases

### Phase 1 — Foundation
- Project setup, Supabase project, migrations, generated types, CI (typecheck, lint, test)
- Domain-locked Google sign-in, auth hook, `is_member()`, middleware
- People, contact fields with visibility, permissions, admin page
- Units, positions, assignments (primary/secondary/experience), org tree, open positions, directory, profiles
- Seed script with the real unit structure (to be filled by Anssi)
- Deploy to Vercel

Done when: a member signs in with their team account, sees the org tree, edits their profile; a non-team Google account cannot sign in; an admin can create a unit and position and assign people.

### Phase 2 — Tasks, parts, notifications
- Milestones, tasks, assignees, subtasks, dependencies, comments, links (Drive name resolution), activity log
- List, kanban, timeline, calendar views; "My tasks"
- Part requests with routing to unit partner owner, parts board, task ↔ part links, minimal `companies` stub
- Inventory: items, stock movements (use/borrow/return), low-stock view, add received parts to inventory
- In-app notifications, PWA manifest + service worker, Web Push, preferences, daily due-date cron

Done when: a lead can plan a milestone with tasks on a timeline, assign several people, request a part from a task; the partnerships owner gets a push notification and can move it through sourcing.

### Phase 3 — Onboarding
- Templates, checklists, suggestion on first primary assignment

### Phase 4 — Partner management
- Designed 2026-11, see §7 "Partners" (access split, seasons Sep–Aug, contracts, obligations, interaction log, reminders, value report).
- Gmail (own mailbox only) is a later step; the `gmail.readonly` scope is added only then.

### Later / maybe
- Telegram bot as second notification channel
- Automatic Workspace account creation for new members (only if reliable; manual is fine)
- Import existing tasks from Google Sheets (CSV import)
- Budget tracking per unit

## 10. Environment variables

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=          # server only
ALLOWED_EMAIL_DOMAIN=aaltoformulateam.fi
GOOGLE_SERVICE_ACCOUNT_JSON=        # server only, phase 2+
GOOGLE_IMPERSONATE_ADMIN=           # admin email for directory reads
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=                  # server only
VAPID_SUBJECT=mailto:contact@aaltoformulateam.fi
CRON_SECRET=
```

## 11. Manual setup steps (done by Anssi, not code)

1. Create GitHub repo, e.g. `Aalto-Formula-Team/aft-portal`.
2. Create Supabase project (EU region, e.g. Frankfurt or Stockholm) — one for dev, later one for prod.
3. Google Cloud project → OAuth consent screen **Internal** → OAuth client (web) → add Supabase callback URL → paste client ID/secret into Supabase Auth Google provider.
4. Phase 2: create service account, enable Drive API + Admin SDK, grant domain-wide delegation in Google Admin console (Security → API controls) with only the needed scopes.
5. Vercel project linked to the repo, env vars set, custom domain `portal.aaltoformulateam.fi` (DNS CNAME in the domain's DNS settings).
6. Generate VAPID keys (`npx web-push generate-vapid-keys`).
