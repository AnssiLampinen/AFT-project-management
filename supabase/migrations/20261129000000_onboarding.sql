-- Phase 3: onboarding (SPEC §7 "Onboarding").
-- Templates are lists of steps for a group (everyone, a unit, a position). Assigning one to a
-- person copies its steps into a checklist, so later template edits never change a checklist
-- someone is already working through.

alter type public.notification_type add value if not exists 'onboarding_assigned';

-- ---------------------------------------------------------------------------
-- Templates
-- ---------------------------------------------------------------------------

create table public.onboarding_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 200),
  description text check (description is null or length(description) <= 5000),
  unit_id uuid references public.units (id) on delete restrict, -- null = everyone
  position_id uuid references public.positions (id) on delete restrict, -- null = any position
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index onboarding_templates_unit_idx on public.onboarding_templates (unit_id);
create index onboarding_templates_position_idx on public.onboarding_templates (position_id);
create trigger onboarding_templates_set_updated_at before update on public.onboarding_templates
  for each row execute function public.set_updated_at();
alter table public.onboarding_templates enable row level security;

create table public.onboarding_template_items (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.onboarding_templates (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 300),
  description text check (description is null or length(description) <= 5000),
  link_url text check (link_url is null or (link_url ~ '^https://' and length(link_url) <= 2000)),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index onboarding_template_items_template_idx on public.onboarding_template_items (template_id, sort_order);
create trigger onboarding_template_items_set_updated_at before update on public.onboarding_template_items
  for each row execute function public.set_updated_at();
alter table public.onboarding_template_items enable row level security;

-- ---------------------------------------------------------------------------
-- Checklists (one per person per template; steps copied at assignment)
-- ---------------------------------------------------------------------------

create table public.onboarding_checklists (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  template_id uuid references public.onboarding_templates (id) on delete set null,
  title text not null check (length(trim(title)) between 1 and 200), -- copied from the template
  assigned_by uuid references public.people (id) on delete set null,
  completed_at timestamptz, -- maintained by a trigger when every step is done
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index onboarding_checklists_person_template_key
  on public.onboarding_checklists (person_id, template_id) where template_id is not null;
create index onboarding_checklists_person_idx on public.onboarding_checklists (person_id);
create trigger onboarding_checklists_set_updated_at before update on public.onboarding_checklists
  for each row execute function public.set_updated_at();
alter table public.onboarding_checklists enable row level security;

create table public.onboarding_checklist_items (
  id uuid primary key default gen_random_uuid(),
  checklist_id uuid not null references public.onboarding_checklists (id) on delete cascade,
  template_item_id uuid references public.onboarding_template_items (id) on delete set null,
  title text not null check (length(trim(title)) between 1 and 300),
  description text check (description is null or length(description) <= 5000),
  link_url text check (link_url is null or (link_url ~ '^https://' and length(link_url) <= 2000)),
  sort_order integer not null default 0,
  done_at timestamptz,
  done_by uuid references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index onboarding_checklist_items_checklist_idx on public.onboarding_checklist_items (checklist_id, sort_order);
create trigger onboarding_checklist_items_set_updated_at before update on public.onboarding_checklist_items
  for each row execute function public.set_updated_at();
alter table public.onboarding_checklist_items enable row level security;

-- ---------------------------------------------------------------------------
-- Helpers and triggers
-- ---------------------------------------------------------------------------

-- Owner of the checklist, or an onboarding manager.
create function public.can_work_checklist(p_checklist_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_member() and (
    public.has_permission('manage_onboarding')
    or exists (
      select 1 from public.onboarding_checklists c
      where c.id = p_checklist_id and c.person_id = public.current_person_id()
    )
  );
$$;

revoke execute on function public.can_work_checklist(uuid) from public, anon;
grant execute on function public.can_work_checklist(uuid) to authenticated;

-- Members may only tick / untick a step; who ticked it is recorded here, not by the client.
create function public.onboarding_checklist_items_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if (new.checklist_id, new.template_item_id, new.title, new.description, new.link_url, new.sort_order, new.created_at)
     is distinct from
     (old.checklist_id, old.template_item_id, old.title, old.description, old.link_url, old.sort_order, old.created_at) then
    raise exception 'Only the done state of a step can be changed' using errcode = 'insufficient_privilege';
  end if;
  if new.done_at is distinct from old.done_at then
    new.done_by := case when new.done_at is null then null else public.current_person_id() end;
  else
    new.done_by := old.done_by;
  end if;
  return new;
end;
$$;

create trigger onboarding_checklist_items_guard
  before update on public.onboarding_checklist_items
  for each row execute function public.onboarding_checklist_items_guard();

-- Keep completed_at in step with the items.
create function public.onboarding_checklist_sync_completed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_open integer;
  v_total integer;
begin
  select count(*) filter (where done_at is null), count(*)
    into v_open, v_total
  from public.onboarding_checklist_items
  where checklist_id = new.checklist_id;

  update public.onboarding_checklists
     set completed_at = case when v_total > 0 and v_open = 0 then coalesce(completed_at, now()) else null end
   where id = new.checklist_id
     and completed_at is distinct from case when v_total > 0 and v_open = 0 then coalesce(completed_at, now()) else null end;
  return new;
end;
$$;

create trigger onboarding_checklist_items_sync_completed
  after update of done_at on public.onboarding_checklist_items
  for each row execute function public.onboarding_checklist_sync_completed();

-- Assign a template: create the checklist and copy its steps. Onboarding managers only.
create function public.assign_onboarding(p_person_id uuid, p_template_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
  v_checklist uuid;
begin
  if not public.has_permission('manage_onboarding') then
    raise exception 'Only onboarding managers can assign checklists' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.people where id = p_person_id and removed_at is null) then
    raise exception 'Person not found' using errcode = 'foreign_key_violation';
  end if;
  select title into v_title from public.onboarding_templates where id = p_template_id;
  if v_title is null then
    raise exception 'Template not found' using errcode = 'foreign_key_violation';
  end if;
  if exists (select 1 from public.onboarding_checklists where person_id = p_person_id and template_id = p_template_id) then
    raise exception 'This checklist is already assigned to them' using errcode = 'unique_violation';
  end if;

  insert into public.onboarding_checklists (person_id, template_id, title, assigned_by)
  values (p_person_id, p_template_id, v_title, public.current_person_id())
  returning id into v_checklist;

  insert into public.onboarding_checklist_items (checklist_id, template_item_id, title, description, link_url, sort_order)
  select v_checklist, i.id, i.title, i.description, i.link_url, i.sort_order
  from public.onboarding_template_items i
  where i.template_id = p_template_id;

  perform public.notify(p_person_id, 'onboarding_assigned', 'Onboarding checklist: ' || v_title, null, '/onboarding');
  return v_checklist;
end;
$$;

revoke execute on function public.assign_onboarding(uuid, uuid) from public, anon;
grant execute on function public.assign_onboarding(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

create policy "members read onboarding templates" on public.onboarding_templates for select to authenticated
  using ((select public.is_member()));
create policy "onboarding managers write templates" on public.onboarding_templates for all to authenticated
  using ((select public.has_permission('manage_onboarding')))
  with check ((select public.has_permission('manage_onboarding')));

create policy "members read onboarding template items" on public.onboarding_template_items for select to authenticated
  using ((select public.is_member()));
create policy "onboarding managers write template items" on public.onboarding_template_items for all to authenticated
  using ((select public.has_permission('manage_onboarding')))
  with check ((select public.has_permission('manage_onboarding')));

-- Checklists are private to their owner and onboarding managers. Created only by
-- assign_onboarding(); no insert or update policy.
create policy "owners and managers read checklists" on public.onboarding_checklists for select to authenticated
  using (
    person_id = (select public.current_person_id())
    or (select public.has_permission('manage_onboarding'))
  );
create policy "onboarding managers remove checklists" on public.onboarding_checklists for delete to authenticated
  using ((select public.has_permission('manage_onboarding')));

create policy "owners and managers read checklist items" on public.onboarding_checklist_items for select to authenticated
  using (public.can_work_checklist(checklist_id));
create policy "owners and managers tick checklist items" on public.onboarding_checklist_items for update to authenticated
  using (public.can_work_checklist(checklist_id))
  with check (public.can_work_checklist(checklist_id));
