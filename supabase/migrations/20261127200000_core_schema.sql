-- Core schema: people and org structure (docs/SPEC.md §7 "People & org").
-- RLS policies live in a later migration; RLS is enabled on every table here.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.contact_field_kind as enum ('phone', 'telegram', 'linkedin', 'other');
create type public.contact_visibility as enum ('only_me', 'board', 'all_members');
create type public.app_permission as enum (
  'admin',
  'manage_org',
  'manage_tasks',
  'manage_parts',
  'manage_partners',
  'manage_onboarding'
);
create type public.unit_kind as enum ('board', 'team', 'subteam', 'group');
create type public.assignment_kind as enum ('primary', 'secondary');

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

-- The only email domain allowed to use the portal. Immutable so it can be used in
-- check constraints. Changing the domain requires a new migration on purpose.
create function public.is_allowed_email(email text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(lower(email) ~ '^[^@\s]+@aaltoformulateam\.fi$', false);
$$;

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- people
-- ---------------------------------------------------------------------------

create table public.people (
  id uuid primary key default gen_random_uuid(),
  -- Null until the member first signs in (an admin may pre-create the row), or after the
  -- auth user is deleted. The row is re-linked by email on next sign-in.
  user_id uuid unique references auth.users (id) on delete set null,
  email text not null,
  full_name text not null check (length(trim(full_name)) between 1 and 200),
  display_name text check (display_name is null or length(display_name) <= 100),
  avatar_url text check (avatar_url is null or avatar_url ~ '^https://'),
  bio text check (bio is null or length(bio) <= 2000),
  joined_on date,
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint people_email_domain check (public.is_allowed_email(email)),
  constraint people_email_lowercase check (email = lower(email))
);

create unique index people_email_key on public.people (email);
create index people_active_idx on public.people (full_name) where removed_at is null;

create trigger people_set_updated_at
  before update on public.people
  for each row execute function public.set_updated_at();

alter table public.people enable row level security;

-- ---------------------------------------------------------------------------
-- person_contact_fields
-- ---------------------------------------------------------------------------

create table public.person_contact_fields (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  kind public.contact_field_kind not null,
  label text check (label is null or length(label) <= 100),
  value text not null check (length(trim(value)) between 1 and 500),
  visibility public.contact_visibility not null default 'only_me',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index person_contact_fields_person_idx on public.person_contact_fields (person_id);

create trigger person_contact_fields_set_updated_at
  before update on public.person_contact_fields
  for each row execute function public.set_updated_at();

alter table public.person_contact_fields enable row level security;

-- ---------------------------------------------------------------------------
-- person_permissions
-- ---------------------------------------------------------------------------

create table public.person_permissions (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  permission public.app_permission not null,
  granted_by uuid references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (person_id, permission)
);

create trigger person_permissions_set_updated_at
  before update on public.person_permissions
  for each row execute function public.set_updated_at();

alter table public.person_permissions enable row level security;

-- ---------------------------------------------------------------------------
-- units (tree)
-- ---------------------------------------------------------------------------

create table public.units (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind public.unit_kind not null,
  parent_id uuid references public.units (id) on delete restrict,
  description text check (description is null or length(description) <= 2000),
  sort_order integer not null default 0,
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint units_not_own_parent check (parent_id is null or parent_id <> id)
);

create index units_parent_idx on public.units (parent_id);

create trigger units_set_updated_at
  before update on public.units
  for each row execute function public.set_updated_at();

-- Prevent cycles in the unit tree (A -> B -> A).
create function public.units_prevent_cycle()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id is not null and exists (
    with recursive ancestors as (
      select u.id, u.parent_id from public.units u where u.id = new.parent_id
      union
      select u.id, u.parent_id from public.units u join ancestors a on u.id = a.parent_id
    )
    select 1 from ancestors where id = new.id
  ) then
    raise exception 'A unit cannot be placed under itself or one of its own sub-units'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger units_prevent_cycle
  before insert or update of parent_id on public.units
  for each row execute function public.units_prevent_cycle();

alter table public.units enable row level security;

-- ---------------------------------------------------------------------------
-- positions
-- ---------------------------------------------------------------------------

create table public.positions (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units (id) on delete restrict,
  title text not null check (length(trim(title)) between 1 and 150),
  description text check (description is null or length(description) <= 2000),
  is_lead boolean not null default false,
  sort_order integer not null default 0,
  max_holders integer check (max_holders is null or max_holders > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index positions_unit_idx on public.positions (unit_id);

create trigger positions_set_updated_at
  before update on public.positions
  for each row execute function public.set_updated_at();

alter table public.positions enable row level security;

-- ---------------------------------------------------------------------------
-- assignments
-- ---------------------------------------------------------------------------

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  -- restrict: a position with history (experience) cannot be deleted.
  position_id uuid not null references public.positions (id) on delete restrict,
  kind public.assignment_kind not null default 'primary',
  started_on date not null default current_date,
  ended_on date, -- null = current
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint assignments_dates check (ended_on is null or ended_on >= started_on)
);

create index assignments_person_idx on public.assignments (person_id);
create index assignments_position_idx on public.assignments (position_id);
-- A person can hold the same position only once at a time.
create unique index assignments_one_current_per_position
  on public.assignments (person_id, position_id)
  where ended_on is null;

create trigger assignments_set_updated_at
  before update on public.assignments
  for each row execute function public.set_updated_at();

-- An assignment is current when it has no end date, or the end date is in the future.
create function public.is_current_assignment(ended_on date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select ended_on is null or ended_on > current_date;
$$;

-- Enforce positions.max_holders for current assignments.
create function public.assignments_enforce_max_holders()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_max integer;
  v_count integer;
begin
  if not public.is_current_assignment(new.ended_on) then
    return new;
  end if;

  -- Lock the position row so concurrent assignments are serialized.
  select max_holders into v_max from public.positions where id = new.position_id for update;
  if v_max is null then
    return new;
  end if;

  select count(*) into v_count
  from public.assignments a
  where a.position_id = new.position_id
    and a.id <> new.id
    and public.is_current_assignment(a.ended_on);

  if v_count >= v_max then
    raise exception 'Position is full (max % holder(s))', v_max
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger assignments_enforce_max_holders
  before insert or update of position_id, ended_on on public.assignments
  for each row execute function public.assignments_enforce_max_holders();

alter table public.assignments enable row level security;

-- ---------------------------------------------------------------------------
-- unit_partner_owners
-- ---------------------------------------------------------------------------

create table public.unit_partner_owners (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (unit_id, person_id)
);

create index unit_partner_owners_person_idx on public.unit_partner_owners (person_id);

create trigger unit_partner_owners_set_updated_at
  before update on public.unit_partner_owners
  for each row execute function public.set_updated_at();

alter table public.unit_partner_owners enable row level security;
