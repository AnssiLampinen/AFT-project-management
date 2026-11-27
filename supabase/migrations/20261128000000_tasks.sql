-- Phase 2: milestones and tasks (docs/SPEC.md §7 "Tasks").
-- Members can read everything; members edit tasks they created or are assigned to;
-- manage_tasks edits anything.

create type public.milestone_status as enum ('planned', 'active', 'done', 'cancelled');
create type public.task_status as enum ('todo', 'in_progress', 'blocked', 'review', 'done', 'cancelled');
create type public.task_priority as enum ('low', 'normal', 'high', 'urgent');

-- ---------------------------------------------------------------------------
-- milestones
-- ---------------------------------------------------------------------------

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 200),
  description text check (description is null or length(description) <= 10000),
  unit_id uuid references public.units (id) on delete set null, -- null = team-wide
  start_date date,
  due_date date,
  status public.milestone_status not null default 'planned',
  owner_id uuid references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint milestones_dates check (start_date is null or due_date is null or due_date >= start_date)
);

create index milestones_unit_idx on public.milestones (unit_id);
create index milestones_owner_idx on public.milestones (owner_id);
create trigger milestones_set_updated_at before update on public.milestones
  for each row execute function public.set_updated_at();
alter table public.milestones enable row level security;

-- ---------------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------------

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 300),
  description text check (description is null or length(description) <= 20000), -- markdown
  unit_id uuid references public.units (id) on delete set null,
  milestone_id uuid references public.milestones (id) on delete set null,
  parent_task_id uuid references public.tasks (id) on delete cascade,
  status public.task_status not null default 'todo',
  priority public.task_priority not null default 'normal',
  start_date date,
  due_date date,
  progress integer check (progress is null or progress between 0 and 100),
  created_by uuid references public.people (id) on delete set null default public.current_person_id(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_dates check (start_date is null or due_date is null or due_date >= start_date),
  constraint tasks_not_own_parent check (parent_task_id is null or parent_task_id <> id)
);

create index tasks_unit_idx on public.tasks (unit_id);
create index tasks_milestone_idx on public.tasks (milestone_id);
create index tasks_parent_idx on public.tasks (parent_task_id);
create index tasks_due_idx on public.tasks (due_date) where status not in ('done', 'cancelled');
create trigger tasks_set_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();

create function public.tasks_prevent_parent_cycle()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_task_id is not null and exists (
    with recursive ancestors as (
      select t.id, t.parent_task_id from public.tasks t where t.id = new.parent_task_id
      union
      select t.id, t.parent_task_id from public.tasks t join ancestors a on t.id = a.parent_task_id
    )
    select 1 from ancestors where id = new.id
  ) then
    raise exception 'A task cannot be a subtask of itself or of its own subtasks'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger tasks_prevent_parent_cycle
  before insert or update of parent_task_id on public.tasks
  for each row execute function public.tasks_prevent_parent_cycle();

alter table public.tasks enable row level security;

-- ---------------------------------------------------------------------------
-- task child tables
-- ---------------------------------------------------------------------------

create table public.task_assignees (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (task_id, person_id)
);
create index task_assignees_person_idx on public.task_assignees (person_id);
create trigger task_assignees_set_updated_at before update on public.task_assignees
  for each row execute function public.set_updated_at();
alter table public.task_assignees enable row level security;

create table public.task_dependencies (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  depends_on_task_id uuid not null references public.tasks (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (task_id, depends_on_task_id),
  constraint task_dependencies_not_self check (task_id <> depends_on_task_id)
);
create index task_dependencies_depends_idx on public.task_dependencies (depends_on_task_id);
create trigger task_dependencies_set_updated_at before update on public.task_dependencies
  for each row execute function public.set_updated_at();

create function public.task_dependencies_prevent_cycle()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    with recursive chain as (
      select d.depends_on_task_id as id from public.task_dependencies d where d.task_id = new.depends_on_task_id
      union
      select d.depends_on_task_id from public.task_dependencies d join chain c on d.task_id = c.id
    )
    select 1 from chain where id = new.task_id
  ) or new.depends_on_task_id = new.task_id then
    raise exception 'This dependency would create a loop' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger task_dependencies_prevent_cycle
  before insert or update on public.task_dependencies
  for each row execute function public.task_dependencies_prevent_cycle();
alter table public.task_dependencies enable row level security;

create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  author_id uuid references public.people (id) on delete set null default public.current_person_id(),
  body text not null check (length(trim(body)) between 1 and 10000), -- markdown
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index task_comments_task_idx on public.task_comments (task_id, created_at);
create trigger task_comments_set_updated_at before update on public.task_comments
  for each row execute function public.set_updated_at();

create function public.task_comments_set_edited_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.body is distinct from old.body then
    new.edited_at := now();
  end if;
  new.author_id := old.author_id;
  new.task_id := old.task_id;
  return new;
end;
$$;

create trigger task_comments_set_edited_at
  before update on public.task_comments
  for each row execute function public.task_comments_set_edited_at();
alter table public.task_comments enable row level security;

create table public.task_links (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  url text not null check (url ~ '^https://' and length(url) <= 2000),
  title text check (title is null or length(title) <= 300),
  mime_type text check (mime_type is null or length(mime_type) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index task_links_task_idx on public.task_links (task_id);
create trigger task_links_set_updated_at before update on public.task_links
  for each row execute function public.set_updated_at();
alter table public.task_links enable row level security;

-- Append-only history, written only by triggers.
create table public.task_activity (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  actor_id uuid references public.people (id) on delete set null,
  kind text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index task_activity_task_idx on public.task_activity (task_id, created_at);
alter table public.task_activity enable row level security;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- True if the current member may edit the task: manage_tasks, creator, or assignee.
create function public.can_edit_task(p_task_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_member() and (
    public.has_permission('manage_tasks')
    or exists (select 1 from public.tasks t where t.id = p_task_id and t.created_by = public.current_person_id())
    or exists (
      select 1 from public.task_assignees a
      where a.task_id = p_task_id and a.person_id = public.current_person_id()
    )
  );
$$;

revoke execute on function public.can_edit_task(uuid) from public, anon;
grant execute on function public.can_edit_task(uuid) to authenticated;

create function public.log_task_activity(p_task_id uuid, p_kind text, p_data jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.task_activity (task_id, actor_id, kind, data)
  values (p_task_id, public.current_person_id(), p_kind, coalesce(p_data, '{}'::jsonb));
$$;

revoke execute on function public.log_task_activity(uuid, text, jsonb) from public, anon, authenticated;

-- Activity triggers run as the table owner so they can write task_activity.
create function public.tasks_log_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_task_activity(new.id, 'created', jsonb_build_object('title', new.title));
    return new;
  end if;

  if new.status is distinct from old.status then
    perform public.log_task_activity(new.id, 'status', jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  if new.priority is distinct from old.priority then
    perform public.log_task_activity(new.id, 'priority', jsonb_build_object('from', old.priority, 'to', new.priority));
  end if;
  if new.due_date is distinct from old.due_date then
    perform public.log_task_activity(new.id, 'due_date', jsonb_build_object('from', old.due_date, 'to', new.due_date));
  end if;
  if new.start_date is distinct from old.start_date then
    perform public.log_task_activity(new.id, 'start_date', jsonb_build_object('from', old.start_date, 'to', new.start_date));
  end if;
  if new.title is distinct from old.title then
    perform public.log_task_activity(new.id, 'title', jsonb_build_object('from', old.title, 'to', new.title));
  end if;
  if new.progress is distinct from old.progress then
    perform public.log_task_activity(new.id, 'progress', jsonb_build_object('from', old.progress, 'to', new.progress));
  end if;
  if new.milestone_id is distinct from old.milestone_id then
    perform public.log_task_activity(new.id, 'milestone', jsonb_build_object('from', old.milestone_id, 'to', new.milestone_id));
  end if;
  return new;
end;
$$;

create trigger tasks_log_activity
  after insert or update on public.tasks
  for each row execute function public.tasks_log_activity();

create function public.task_assignees_log_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_task_activity(new.task_id, 'assignee_added', jsonb_build_object('person_id', new.person_id));
    return new;
  end if;
  -- Skip logging when the whole task is being deleted.
  if exists (select 1 from public.tasks where id = old.task_id) then
    perform public.log_task_activity(old.task_id, 'assignee_removed', jsonb_build_object('person_id', old.person_id));
  end if;
  return old;
end;
$$;

create trigger task_assignees_log_activity
  after insert or delete on public.task_assignees
  for each row execute function public.task_assignees_log_activity();

-- created_by never changes after insert (except for trusted server code).
create function public.tasks_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null and new.created_by is distinct from old.created_by then
    raise exception 'created_by cannot be changed' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger tasks_guard_update
  before update on public.tasks
  for each row execute function public.tasks_guard_update();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

create policy "members read milestones" on public.milestones for select to authenticated
  using ((select public.is_member()));
create policy "members create milestones" on public.milestones for insert to authenticated
  with check ((select public.is_member()));
create policy "owners and task managers update milestones" on public.milestones for update to authenticated
  using ((select public.has_permission('manage_tasks')) or owner_id = (select public.current_person_id()))
  with check ((select public.is_member()));
create policy "owners and task managers delete milestones" on public.milestones for delete to authenticated
  using ((select public.has_permission('manage_tasks')) or owner_id = (select public.current_person_id()));

create policy "members read tasks" on public.tasks for select to authenticated
  using ((select public.is_member()));
create policy "members create tasks as themselves" on public.tasks for insert to authenticated
  with check ((select public.is_member()) and created_by = (select public.current_person_id()));
create policy "creators, assignees and task managers update tasks" on public.tasks for update to authenticated
  using (public.can_edit_task(id))
  with check ((select public.is_member()));
create policy "creators and task managers delete tasks" on public.tasks for delete to authenticated
  using (
    (select public.has_permission('manage_tasks'))
    or created_by = (select public.current_person_id())
  );

create policy "members read assignees" on public.task_assignees for select to authenticated
  using ((select public.is_member()));
create policy "task editors add assignees" on public.task_assignees for insert to authenticated
  with check (public.can_edit_task(task_id));
create policy "task editors remove assignees" on public.task_assignees for delete to authenticated
  using (public.can_edit_task(task_id));

create policy "members read dependencies" on public.task_dependencies for select to authenticated
  using ((select public.is_member()));
create policy "task editors add dependencies" on public.task_dependencies for insert to authenticated
  with check (public.can_edit_task(task_id));
create policy "task editors remove dependencies" on public.task_dependencies for delete to authenticated
  using (public.can_edit_task(task_id));

create policy "members read comments" on public.task_comments for select to authenticated
  using ((select public.is_member()));
create policy "members comment as themselves" on public.task_comments for insert to authenticated
  with check ((select public.is_member()) and author_id = (select public.current_person_id()));
create policy "authors edit own comments" on public.task_comments for update to authenticated
  using (author_id = (select public.current_person_id()))
  with check (author_id = (select public.current_person_id()));
create policy "authors and task managers delete comments" on public.task_comments for delete to authenticated
  using (author_id = (select public.current_person_id()) or (select public.has_permission('manage_tasks')));

create policy "members read task links" on public.task_links for select to authenticated
  using ((select public.is_member()));
create policy "task editors add links" on public.task_links for insert to authenticated
  with check (public.can_edit_task(task_id));
create policy "task editors update links" on public.task_links for update to authenticated
  using (public.can_edit_task(task_id)) with check (public.can_edit_task(task_id));
create policy "task editors remove links" on public.task_links for delete to authenticated
  using (public.can_edit_task(task_id));

create policy "members read task activity" on public.task_activity for select to authenticated
  using ((select public.is_member()));
-- No write policies on task_activity: only triggers write it.
