-- Hours and budget per task, for looking back at what time and money went where.
--   tasks.estimated_hours   planned effort
--   task_cost_items         other costs (shipping, services, materials not requested as
--                           parts), each with an estimated and an actual price. Linked part
--                           requests count towards the task budget with their own prices.
--   time_entries            who worked how many hours on which day
-- Parent tasks show their subtasks' totals too (task_subtree_ids).

alter table public.tasks
  add column estimated_hours numeric(8, 2) check (estimated_hours is null or estimated_hours >= 0);

-- ---------------------------------------------------------------------------
-- Cost items: members read; task editors (creator, assignees, task managers) change.
-- ---------------------------------------------------------------------------
create table public.task_cost_items (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  quantity numeric(12, 3) not null default 1 check (quantity > 0),
  estimated_unit_price_eur numeric(12, 2) check (estimated_unit_price_eur is null or estimated_unit_price_eur >= 0),
  actual_unit_price_eur numeric(12, 2) check (actual_unit_price_eur is null or actual_unit_price_eur >= 0),
  estimated_total_eur numeric(14, 2) generated always as (round(estimated_unit_price_eur * quantity, 2)) stored,
  actual_total_eur numeric(14, 2) generated always as (round(actual_unit_price_eur * quantity, 2)) stored,
  notes text check (notes is null or length(notes) <= 1000),
  created_by uuid references public.people (id) on delete set null default public.current_person_id(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index task_cost_items_task_idx on public.task_cost_items (task_id);
create trigger task_cost_items_set_updated_at before update on public.task_cost_items
  for each row execute function public.set_updated_at();
alter table public.task_cost_items enable row level security;

create policy "members read task costs" on public.task_cost_items for select to authenticated
  using ((select public.is_member()));
create policy "task editors add costs" on public.task_cost_items for insert to authenticated
  with check (public.can_edit_task(task_id) and created_by is not distinct from (select public.current_person_id()));
create policy "task editors update costs" on public.task_cost_items for update to authenticated
  using (public.can_edit_task(task_id))
  with check (public.can_edit_task(task_id));
create policy "task editors delete costs" on public.task_cost_items for delete to authenticated
  using (public.can_edit_task(task_id));

-- ---------------------------------------------------------------------------
-- Time entries: any member logs their own hours on any task; task editors may log for
-- others and fix or delete any entry on their task.
-- ---------------------------------------------------------------------------
create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade default public.current_person_id(),
  worked_on date not null default current_date,
  hours numeric(5, 2) not null check (hours > 0 and hours <= 24),
  note text check (note is null or length(note) <= 500),
  created_by uuid references public.people (id) on delete set null default public.current_person_id(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index time_entries_task_idx on public.time_entries (task_id);
create index time_entries_person_idx on public.time_entries (person_id, worked_on);
create trigger time_entries_set_updated_at before update on public.time_entries
  for each row execute function public.set_updated_at();
alter table public.time_entries enable row level security;

create policy "members read time entries" on public.time_entries for select to authenticated
  using ((select public.is_member()));
create policy "members log own hours, editors log any" on public.time_entries for insert to authenticated
  with check (
    (select public.is_member())
    and created_by is not distinct from (select public.current_person_id())
    and (person_id = (select public.current_person_id()) or public.can_edit_task(task_id))
  );
create policy "own entries or task editors update" on public.time_entries for update to authenticated
  using (person_id = (select public.current_person_id()) or public.can_edit_task(task_id))
  with check (
    (select public.is_member())
    and (person_id = (select public.current_person_id()) or public.can_edit_task(task_id))
  );
create policy "own entries or task editors delete" on public.time_entries for delete to authenticated
  using (person_id = (select public.current_person_id()) or public.can_edit_task(task_id));

-- ---------------------------------------------------------------------------
-- A task and every task below it (subtasks of subtasks…). Runs as the caller, so RLS
-- applies. Depth-capped against accidental cycles.
-- ---------------------------------------------------------------------------
create function public.task_subtree_ids(p_task_id uuid)
returns setof uuid
language sql
stable
set search_path = ''
as $$
  with recursive tree(id, depth) as (
    select t.id, 0 from public.tasks t where t.id = p_task_id
    union
    select c.id, tree.depth + 1 from public.tasks c join tree on c.parent_task_id = tree.id where tree.depth < 20
  )
  select id from tree;
$$;

revoke execute on function public.task_subtree_ids(uuid) from public, anon;
grant execute on function public.task_subtree_ids(uuid) to authenticated;
