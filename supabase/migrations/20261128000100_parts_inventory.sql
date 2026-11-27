-- Phase 2: part requests (SPEC §7 "Parts") and inventory (SPEC §7 "Inventory").

create type public.part_status as enum ('requested', 'sourcing', 'secured', 'ordered', 'received', 'cancelled');
create type public.sourcing_method as enum (
  'undecided', 'partner_in_kind', 'partner_discount', 'purchase', 'in_house'
);
create type public.inventory_reason as enum ('received', 'used', 'borrowed', 'returned', 'adjusted', 'lost');

-- ---------------------------------------------------------------------------
-- companies (minimal stub; full partner management is Phase 4)
-- ---------------------------------------------------------------------------

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  website text check (website is null or (website ~ '^https://' and length(website) <= 500)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index companies_name_key on public.companies (lower(name));
create trigger companies_set_updated_at before update on public.companies
  for each row execute function public.set_updated_at();
alter table public.companies enable row level security;

-- ---------------------------------------------------------------------------
-- part_requests
-- ---------------------------------------------------------------------------

create table public.part_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  description text check (description is null or length(description) <= 10000),
  quantity numeric(12, 3) not null default 1 check (quantity > 0),
  unit_id uuid not null references public.units (id) on delete restrict, -- requesting team
  requested_by uuid references public.people (id) on delete set null default public.current_person_id(),
  needed_by date,
  estimated_cost_eur numeric(12, 2) check (estimated_cost_eur is null or estimated_cost_eur >= 0),
  status public.part_status not null default 'requested',
  sourcing_method public.sourcing_method not null default 'undecided',
  handler_id uuid references public.people (id) on delete set null,
  company_id uuid references public.companies (id) on delete set null,
  actual_value_eur numeric(12, 2) check (actual_value_eur is null or actual_value_eur >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index part_requests_unit_idx on public.part_requests (unit_id);
create index part_requests_handler_idx on public.part_requests (handler_id) where status not in ('received', 'cancelled');
create index part_requests_requested_by_idx on public.part_requests (requested_by);
create index part_requests_company_idx on public.part_requests (company_id);
create trigger part_requests_set_updated_at before update on public.part_requests
  for each row execute function public.set_updated_at();

-- Route new requests to the unit's partner owner (or the nearest ancestor unit's).
create function public.part_requests_default_handler()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.handler_id is null then
    select upo.person_id into new.handler_id
    from (
      with recursive chain as (
        select u.id, u.parent_id, 0 as depth from public.units u where u.id = new.unit_id
        union all
        select u.id, u.parent_id, c.depth + 1 from public.units u join chain c on u.id = c.parent_id
        where c.depth < 20
      )
      select id, depth from chain
    ) c
    join public.unit_partner_owners upo on upo.unit_id = c.id
    join public.people p on p.id = upo.person_id and p.removed_at is null
    order by c.depth, upo.created_at
    limit 1;
  end if;
  return new;
end;
$$;

create trigger part_requests_default_handler
  before insert on public.part_requests
  for each row execute function public.part_requests_default_handler();

-- Only manage_parts or the current handler may change sourcing fields.
create function public.part_requests_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.requested_by is distinct from old.requested_by then
    raise exception 'requested_by cannot be changed' using errcode = 'insufficient_privilege';
  end if;
  if not (public.has_permission('manage_parts') or old.handler_id = public.current_person_id()) and (
    new.status is distinct from old.status
    or new.sourcing_method is distinct from old.sourcing_method
    or new.handler_id is distinct from old.handler_id
    or new.company_id is distinct from old.company_id
    or new.actual_value_eur is distinct from old.actual_value_eur
  ) then
    raise exception 'Only the handler or a parts manager can change sourcing details'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger part_requests_guard_update
  before update on public.part_requests
  for each row execute function public.part_requests_guard_update();
alter table public.part_requests enable row level security;

create function public.can_edit_part_request(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_member() and (
    public.has_permission('manage_parts')
    or exists (
      select 1 from public.part_requests r
      where r.id = p_id
        and public.current_person_id() in (r.requested_by, r.handler_id)
    )
  );
$$;

revoke execute on function public.can_edit_part_request(uuid) from public, anon;
grant execute on function public.can_edit_part_request(uuid) to authenticated;

create table public.part_links (
  id uuid primary key default gen_random_uuid(),
  part_request_id uuid not null references public.part_requests (id) on delete cascade,
  url text not null check (url ~ '^https://' and length(url) <= 2000),
  title text check (title is null or length(title) <= 300),
  mime_type text check (mime_type is null or length(mime_type) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index part_links_part_idx on public.part_links (part_request_id);
create trigger part_links_set_updated_at before update on public.part_links
  for each row execute function public.set_updated_at();
alter table public.part_links enable row level security;

create table public.task_parts (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  part_request_id uuid not null references public.part_requests (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (task_id, part_request_id)
);
create index task_parts_part_idx on public.task_parts (part_request_id);
create trigger task_parts_set_updated_at before update on public.task_parts
  for each row execute function public.set_updated_at();
alter table public.task_parts enable row level security;

-- ---------------------------------------------------------------------------
-- inventory
-- ---------------------------------------------------------------------------

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  description text check (description is null or length(description) <= 5000),
  category text check (category is null or length(category) <= 100),
  unit_id uuid references public.units (id) on delete set null, -- owning team, null = shared
  location text check (location is null or length(location) <= 200),
  quantity numeric(12, 3) not null default 0 check (quantity >= 0),
  uom text not null default 'pcs' check (length(trim(uom)) between 1 and 20),
  min_quantity numeric(12, 3) check (min_quantity is null or min_quantity >= 0),
  part_request_id uuid references public.part_requests (id) on delete set null,
  link_url text check (link_url is null or (link_url ~ '^https://' and length(link_url) <= 2000)),
  created_by uuid references public.people (id) on delete set null default public.current_person_id(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index inventory_items_unit_idx on public.inventory_items (unit_id);
create index inventory_items_name_idx on public.inventory_items (lower(name));
create trigger inventory_items_set_updated_at before update on public.inventory_items
  for each row execute function public.set_updated_at();

-- quantity is derived from movements: API users cannot set it directly.
create function public.inventory_items_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null or current_setting('aft.inventory_sync', true) = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.quantity := 0;
    return new;
  end if;
  if new.quantity is distinct from old.quantity then
    raise exception 'Change stock by recording a movement (use, borrow, return, adjust)'
      using errcode = 'insufficient_privilege';
  end if;
  if new.created_by is distinct from old.created_by then
    raise exception 'created_by cannot be changed' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger inventory_items_guard
  before insert or update on public.inventory_items
  for each row execute function public.inventory_items_guard();
alter table public.inventory_items enable row level security;

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items (id) on delete cascade,
  delta numeric(12, 3) not null check (delta <> 0),
  reason public.inventory_reason not null,
  person_id uuid references public.people (id) on delete set null default public.current_person_id(),
  task_id uuid references public.tasks (id) on delete set null,
  note text check (note is null or length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint inventory_movements_sign check (
    (reason in ('received', 'returned') and delta > 0)
    or (reason in ('used', 'borrowed', 'lost') and delta < 0)
    or reason = 'adjusted'
  )
);
create index inventory_movements_item_idx on public.inventory_movements (item_id, created_at);
create index inventory_movements_person_idx on public.inventory_movements (person_id);

-- Apply the movement to the item's quantity; never below zero.
create function public.inventory_movements_apply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new numeric;
begin
  perform set_config('aft.inventory_sync', 'on', true);
  update public.inventory_items
     set quantity = quantity + new.delta
   where id = new.item_id
  returning quantity into v_new;
  perform set_config('aft.inventory_sync', 'off', true);
  if v_new is null then
    raise exception 'Item not found' using errcode = 'foreign_key_violation';
  end if;
  return new;
exception
  when check_violation then
    raise exception 'Not enough in stock' using errcode = 'check_violation';
end;
$$;

create trigger inventory_movements_apply
  after insert on public.inventory_movements
  for each row execute function public.inventory_movements_apply();
alter table public.inventory_movements enable row level security;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

create policy "members read companies" on public.companies for select to authenticated
  using ((select public.is_member()));
create policy "parts and partner managers create companies" on public.companies for insert to authenticated
  with check ((select public.has_permission('manage_parts')) or (select public.has_permission('manage_partners')));
create policy "parts and partner managers update companies" on public.companies for update to authenticated
  using ((select public.has_permission('manage_parts')) or (select public.has_permission('manage_partners')))
  with check ((select public.has_permission('manage_parts')) or (select public.has_permission('manage_partners')));
create policy "partner managers delete companies" on public.companies for delete to authenticated
  using ((select public.has_permission('manage_partners')));

create policy "members read part requests" on public.part_requests for select to authenticated
  using ((select public.is_member()));
create policy "members request parts as themselves" on public.part_requests for insert to authenticated
  with check ((select public.is_member()) and requested_by = (select public.current_person_id()));
create policy "requesters, handlers and parts managers update" on public.part_requests for update to authenticated
  using (public.can_edit_part_request(id))
  with check ((select public.is_member()));
create policy "parts managers, or requesters before sourcing, delete" on public.part_requests for delete to authenticated
  using (
    (select public.has_permission('manage_parts'))
    or (requested_by = (select public.current_person_id()) and status = 'requested')
  );

create policy "members read part links" on public.part_links for select to authenticated
  using ((select public.is_member()));
create policy "part editors add links" on public.part_links for insert to authenticated
  with check (public.can_edit_part_request(part_request_id));
create policy "part editors update links" on public.part_links for update to authenticated
  using (public.can_edit_part_request(part_request_id)) with check (public.can_edit_part_request(part_request_id));
create policy "part editors remove links" on public.part_links for delete to authenticated
  using (public.can_edit_part_request(part_request_id));

create policy "members read task parts" on public.task_parts for select to authenticated
  using ((select public.is_member()));
create policy "task editors link parts" on public.task_parts for insert to authenticated
  with check (public.can_edit_task(task_id) or public.can_edit_part_request(part_request_id));
create policy "task editors unlink parts" on public.task_parts for delete to authenticated
  using (public.can_edit_task(task_id) or public.can_edit_part_request(part_request_id));

create policy "members read inventory" on public.inventory_items for select to authenticated
  using ((select public.is_member()));
create policy "members add inventory items" on public.inventory_items for insert to authenticated
  with check ((select public.is_member()) and created_by = (select public.current_person_id()));
create policy "creators and parts managers update items" on public.inventory_items for update to authenticated
  using (
    (select public.has_permission('manage_parts'))
    or created_by = (select public.current_person_id())
  )
  with check ((select public.is_member()));
create policy "creators and parts managers delete items" on public.inventory_items for delete to authenticated
  using (
    (select public.has_permission('manage_parts'))
    or created_by = (select public.current_person_id())
  );

create policy "members read movements" on public.inventory_movements for select to authenticated
  using ((select public.is_member()));
create policy "members record movements as themselves" on public.inventory_movements for insert to authenticated
  with check ((select public.is_member()) and person_id = (select public.current_person_id()));
-- No update/delete: the movement log is append-only. Fix mistakes with an 'adjusted' movement.
