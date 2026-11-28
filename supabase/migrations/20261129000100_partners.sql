-- Phase 4: partner management (SPEC §7 "Partners").
-- Public to all members: company name, website, logo, owners, current tier (via a function).
-- Private (manage_partners, the company's owners, board read-only): profile, contacts,
-- contracts, interactions. Obligations are also visible to their responsible person.

alter type public.notification_type add value if not exists 'partner_follow_up';
alter type public.notification_type add value if not exists 'obligation_due';
alter type public.notification_type add value if not exists 'contract_ending';

create type public.company_status as enum ('prospect', 'contacted', 'negotiating', 'partner', 'former', 'declined');
create type public.partner_tier as enum ('main', 'gold', 'silver', 'bronze', 'supporter');
create type public.contract_status as enum ('draft', 'sent', 'signed', 'ended', 'cancelled');
create type public.obligation_status as enum ('todo', 'done', 'cancelled');
create type public.interaction_kind as enum ('email', 'call', 'meeting', 'other');

-- ---------------------------------------------------------------------------
-- companies (Phase 2 stub) gets a logo link
-- ---------------------------------------------------------------------------

alter table public.companies
  add column logo_url text check (logo_url is null or (logo_url ~ '^https://' and length(logo_url) <= 2000));

-- ---------------------------------------------------------------------------
-- Seasons: September–August, identified by the start year (2026 = "2026–27")
-- ---------------------------------------------------------------------------

create function public.season_of(p_date date)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when extract(month from p_date) >= 9 then extract(year from p_date)::int
              else extract(year from p_date)::int - 1 end;
$$;

-- ---------------------------------------------------------------------------
-- Owners (readable by all members)
-- ---------------------------------------------------------------------------

create table public.company_owners (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, person_id)
);

create index company_owners_person_idx on public.company_owners (person_id);
create trigger company_owners_set_updated_at before update on public.company_owners
  for each row execute function public.set_updated_at();
alter table public.company_owners enable row level security;

-- ---------------------------------------------------------------------------
-- Access helpers
-- ---------------------------------------------------------------------------

-- Holds a current position in a board unit.
create function public.is_board_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.assignments a
    join public.positions p on p.id = a.position_id
    join public.units u on u.id = p.unit_id
    where a.person_id = public.current_person_id()
      and u.kind = 'board'
      and (a.ended_on is null or a.ended_on > current_date)
  );
$$;

create function public.is_company_owner(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.company_owners o
    where o.company_id = p_company_id and o.person_id = public.current_person_id()
  );
$$;

-- Read private partner data.
create function public.can_see_company(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_member() and (
    public.has_permission('manage_partners')
    or public.is_board_member()
    or public.is_company_owner(p_company_id)
  );
$$;

-- Change private partner data.
create function public.can_edit_company(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_member() and (
    public.has_permission('manage_partners')
    or public.is_company_owner(p_company_id)
  );
$$;

revoke execute on function public.is_board_member() from public, anon;
revoke execute on function public.is_company_owner(uuid) from public, anon;
revoke execute on function public.can_see_company(uuid) from public, anon;
revoke execute on function public.can_edit_company(uuid) from public, anon;
grant execute on function public.is_board_member() to authenticated;
grant execute on function public.is_company_owner(uuid) to authenticated;
grant execute on function public.can_see_company(uuid) to authenticated;
grant execute on function public.can_edit_company(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Private tables
-- ---------------------------------------------------------------------------

create table public.company_profiles (
  company_id uuid primary key references public.companies (id) on delete cascade,
  status public.company_status not null default 'prospect',
  drive_folder_url text check (drive_folder_url is null or (drive_folder_url ~ '^https://' and length(drive_folder_url) <= 2000)),
  notes text check (notes is null or length(notes) <= 20000),
  next_follow_up_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index company_profiles_follow_up_idx on public.company_profiles (next_follow_up_on) where next_follow_up_on is not null;
create trigger company_profiles_set_updated_at before update on public.company_profiles
  for each row execute function public.set_updated_at();
alter table public.company_profiles enable row level security;

-- Every company has a profile row (existing ones too), so pages can always update it.
create function public.companies_create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.company_profiles (company_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger companies_create_profile
  after insert on public.companies
  for each row execute function public.companies_create_profile();

insert into public.company_profiles (company_id) select id from public.companies on conflict do nothing;

create table public.company_contacts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  title text check (title is null or length(title) <= 200),
  email text check (email is null or (length(email) <= 320 and email ~ '^[^@\s]+@[^@\s]+$')),
  phone text check (phone is null or length(phone) <= 50),
  notes text check (notes is null or length(notes) <= 5000),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index company_contacts_company_idx on public.company_contacts (company_id);
create trigger company_contacts_set_updated_at before update on public.company_contacts
  for each row execute function public.set_updated_at();
alter table public.company_contacts enable row level security;

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  season_start_year integer not null check (season_start_year between 2000 and 2100),
  tier public.partner_tier not null,
  status public.contract_status not null default 'draft',
  start_on date,
  end_on date,
  cash_value_eur numeric(12, 2) not null default 0 check (cash_value_eur >= 0),
  in_kind_value_eur numeric(12, 2) not null default 0 check (in_kind_value_eur >= 0),
  drive_url text check (drive_url is null or (drive_url ~ '^https://' and length(drive_url) <= 2000)),
  notes text check (notes is null or length(notes) <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contracts_dates check (start_on is null or end_on is null or end_on >= start_on)
);

create index contracts_company_idx on public.contracts (company_id, season_start_year);
create index contracts_end_idx on public.contracts (end_on) where status = 'signed';
create trigger contracts_set_updated_at before update on public.contracts
  for each row execute function public.set_updated_at();
alter table public.contracts enable row level security;

create table public.obligations (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 300),
  description text check (description is null or length(description) <= 5000),
  due_on date,
  status public.obligation_status not null default 'todo',
  responsible_id uuid references public.people (id) on delete set null,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index obligations_contract_idx on public.obligations (contract_id);
create index obligations_responsible_idx on public.obligations (responsible_id) where status = 'todo';
create index obligations_due_idx on public.obligations (due_on) where status = 'todo';
create trigger obligations_set_updated_at before update on public.obligations
  for each row execute function public.set_updated_at();
alter table public.obligations enable row level security;

create table public.interactions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  occurred_on date not null default current_date,
  kind public.interaction_kind not null default 'email',
  summary text not null check (length(trim(summary)) between 1 and 5000),
  person_id uuid references public.people (id) on delete set null default public.current_person_id(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index interactions_company_idx on public.interactions (company_id, occurred_on desc);
create trigger interactions_set_updated_at before update on public.interactions
  for each row execute function public.set_updated_at();
alter table public.interactions enable row level security;

-- Company behind a contract (for obligation policies).
create function public.contract_company(p_contract_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select company_id from public.contracts where id = p_contract_id;
$$;

revoke execute on function public.contract_company(uuid) from public, anon;
grant execute on function public.contract_company(uuid) to authenticated;

-- Obligations: done_at follows status; a responsible person who can't edit the company may
-- only change the status.
create function public.obligations_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done') then
    new.done_at := now();
  elsif new.status = 'done' then
    new.done_at := old.done_at;
  elsif new.status <> 'done' then
    new.done_at := null;
  end if;
  if tg_op = 'UPDATE' and auth.uid() is not null
     and not public.can_edit_company(public.contract_company(old.contract_id))
     and (new.contract_id, new.title, new.description, new.due_on, new.responsible_id)
         is distinct from (old.contract_id, old.title, old.description, old.due_on, old.responsible_id) then
    raise exception 'Only the partnership owners can change an obligation''s details'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger obligations_guard
  before insert or update on public.obligations
  for each row execute function public.obligations_guard();

-- Interactions: the author is fixed.
create function public.interactions_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null and (new.person_id, new.company_id) is distinct from (old.person_id, old.company_id) then
    raise exception 'The author and company of a log entry cannot be changed' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger interactions_guard
  before update on public.interactions
  for each row execute function public.interactions_guard();

-- ---------------------------------------------------------------------------
-- Public partner list: current-season tier for every company with a signed contract.
-- Security definer so members see tiers without seeing contracts.
-- ---------------------------------------------------------------------------

create function public.partner_tiers(p_season integer default null)
returns table (company_id uuid, tier public.partner_tier, season_start_year integer)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (c.company_id) c.company_id, c.tier, c.season_start_year
  from public.contracts c
  where public.is_member()
    and c.status in ('signed', 'ended')
    and c.season_start_year = coalesce(p_season, public.season_of(current_date))
  order by c.company_id,
           array_position(array['main', 'gold', 'silver', 'bronze', 'supporter']::public.partner_tier[], c.tier);
$$;

revoke execute on function public.partner_tiers(integer) from public, anon;
grant execute on function public.partner_tiers(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Daily reminders (cron, service role). Each item notifies at most once per reminder.
-- ---------------------------------------------------------------------------

create function public.create_partner_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer := 0;
  r record;
begin
  -- Follow-ups due: owners, once per follow-up date.
  for r in
    select c.id, c.name, p.next_follow_up_on, o.person_id
    from public.company_profiles p
    join public.companies c on c.id = p.company_id
    join public.company_owners o on o.company_id = c.id
    join public.people pe on pe.id = o.person_id and pe.removed_at is null
    where p.next_follow_up_on <= current_date
      and not exists (
        select 1 from public.notifications n
        where n.person_id = o.person_id and n.type = 'partner_follow_up'
          and n.url = '/partners/' || c.id and n.created_at >= p.next_follow_up_on
      )
      and not exists (
        select 1 from public.notification_preferences np
        where np.person_id = o.person_id and np.type = 'partner_follow_up' and not np.in_app_enabled
      )
  loop
    insert into public.notifications (person_id, type, title, url)
    values (r.person_id, 'partner_follow_up', 'Follow up with ' || r.name, '/partners/' || r.id);
    v_count := v_count + 1;
  end loop;

  -- Obligations: a week before and on the due date, to the responsible person.
  for r in
    select ob.id, ob.title, ob.due_on, ob.responsible_id, ct.company_id, co.name as company,
           case when ob.due_on <= current_date then ob.due_on else ob.due_on - 7 end as since
    from public.obligations ob
    join public.contracts ct on ct.id = ob.contract_id
    join public.companies co on co.id = ct.company_id
    join public.people pe on pe.id = ob.responsible_id and pe.removed_at is null
    where ob.status = 'todo'
      and ob.due_on is not null
      and ob.due_on <= current_date + 7
      and not exists (
        select 1 from public.notification_preferences np
        where np.person_id = ob.responsible_id and np.type = 'obligation_due' and not np.in_app_enabled
      )
  loop
    if not exists (
      select 1 from public.notifications n
      where n.person_id = r.responsible_id and n.type = 'obligation_due'
        and n.url = '/partners/' || r.company_id || '?obligation=' || r.id
        and n.created_at >= r.since
    ) then
      insert into public.notifications (person_id, type, title, body, url)
      values (
        r.responsible_id, 'obligation_due',
        case when r.due_on < current_date then 'Overdue for ' when r.due_on = current_date then 'Due today for '
             else 'Due ' || to_char(r.due_on, 'FMDD Mon') || ' for ' end || r.company || ': ' || r.title,
        null,
        '/partners/' || r.company_id || '?obligation=' || r.id
      );
      v_count := v_count + 1;
    end if;
  end loop;

  -- Signed contracts ending within 60 days: owners, once per contract.
  for r in
    select ct.id, ct.company_id, ct.end_on, co.name, o.person_id
    from public.contracts ct
    join public.companies co on co.id = ct.company_id
    join public.company_owners o on o.company_id = ct.company_id
    join public.people pe on pe.id = o.person_id and pe.removed_at is null
    where ct.status = 'signed'
      and ct.end_on between current_date and current_date + 60
      and not exists (
        select 1 from public.notifications n
        where n.person_id = o.person_id and n.type = 'contract_ending'
          and n.url = '/partners/' || ct.company_id || '?contract=' || ct.id
      )
      and not exists (
        select 1 from public.notification_preferences np
        where np.person_id = o.person_id and np.type = 'contract_ending' and not np.in_app_enabled
      )
  loop
    insert into public.notifications (person_id, type, title, url)
    values (
      r.person_id, 'contract_ending',
      'Contract with ' || r.name || ' ends ' || to_char(r.end_on, 'FMDD Mon YYYY') || ': time to talk renewal',
      '/partners/' || r.company_id || '?contract=' || r.id
    );
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke execute on function public.create_partner_reminders() from public, anon, authenticated;
grant execute on function public.create_partner_reminders() to service_role;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

-- companies: owners may now edit their own company's public fields too.
drop policy "parts and partner managers update companies" on public.companies;
create policy "parts managers and partner editors update companies" on public.companies for update to authenticated
  using ((select public.has_permission('manage_parts')) or public.can_edit_company(id))
  with check ((select public.has_permission('manage_parts')) or public.can_edit_company(id));

create policy "members read company owners" on public.company_owners for select to authenticated
  using ((select public.is_member()));
create policy "partner managers add owners" on public.company_owners for insert to authenticated
  with check ((select public.has_permission('manage_partners')));
create policy "partner managers remove owners" on public.company_owners for delete to authenticated
  using ((select public.has_permission('manage_partners')));

create policy "partner team reads profiles" on public.company_profiles for select to authenticated
  using (public.can_see_company(company_id));
create policy "partner editors update profiles" on public.company_profiles for update to authenticated
  using (public.can_edit_company(company_id))
  with check (public.can_edit_company(company_id));

create policy "partner team reads contacts" on public.company_contacts for select to authenticated
  using (public.can_see_company(company_id));
create policy "partner editors add contacts" on public.company_contacts for insert to authenticated
  with check (public.can_edit_company(company_id));
create policy "partner editors update contacts" on public.company_contacts for update to authenticated
  using (public.can_edit_company(company_id))
  with check (public.can_edit_company(company_id));
create policy "partner editors remove contacts" on public.company_contacts for delete to authenticated
  using (public.can_edit_company(company_id));

create policy "partner team reads contracts" on public.contracts for select to authenticated
  using (public.can_see_company(company_id));
create policy "partner editors add contracts" on public.contracts for insert to authenticated
  with check (public.can_edit_company(company_id));
create policy "partner editors update contracts" on public.contracts for update to authenticated
  using (public.can_edit_company(company_id))
  with check (public.can_edit_company(company_id));
create policy "partner editors remove contracts" on public.contracts for delete to authenticated
  using (public.can_edit_company(company_id));

create policy "partner team and responsible read obligations" on public.obligations for select to authenticated
  using (
    public.can_see_company(public.contract_company(contract_id))
    or responsible_id = (select public.current_person_id())
  );
create policy "partner editors add obligations" on public.obligations for insert to authenticated
  with check (public.can_edit_company(public.contract_company(contract_id)));
create policy "partner editors and responsible update obligations" on public.obligations for update to authenticated
  using (
    public.can_edit_company(public.contract_company(contract_id))
    or responsible_id = (select public.current_person_id())
  )
  with check (
    public.can_edit_company(public.contract_company(contract_id))
    or responsible_id = (select public.current_person_id())
  );
create policy "partner editors remove obligations" on public.obligations for delete to authenticated
  using (public.can_edit_company(public.contract_company(contract_id)));

create policy "partner team reads interactions" on public.interactions for select to authenticated
  using (public.can_see_company(company_id));
create policy "partner editors log interactions as themselves" on public.interactions for insert to authenticated
  with check (public.can_edit_company(company_id) and person_id = (select public.current_person_id()));
create policy "authors and partner managers update interactions" on public.interactions for update to authenticated
  using (
    public.can_edit_company(company_id)
    and (person_id = (select public.current_person_id()) or (select public.has_permission('manage_partners')))
  )
  with check (public.can_edit_company(company_id));
create policy "authors and partner managers remove interactions" on public.interactions for delete to authenticated
  using (
    public.can_edit_company(company_id)
    and (person_id = (select public.current_person_id()) or (select public.has_permission('manage_partners')))
  );
