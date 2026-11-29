-- Time log privacy: who worked when is seen only by that person and by task managers.
-- Everyone sees the cumulative hours of a task (task_hours()).

drop policy "members read time entries" on public.time_entries;
drop policy "members log own hours, editors log any" on public.time_entries;
drop policy "own entries or task editors update" on public.time_entries;
drop policy "own entries or task editors delete" on public.time_entries;

create policy "own entries or task managers read" on public.time_entries for select to authenticated
  using (
    (select public.is_member())
    and (person_id = (select public.current_person_id()) or (select public.has_permission('manage_tasks')))
  );
create policy "members log own hours, task managers log any" on public.time_entries for insert to authenticated
  with check (
    (select public.is_member())
    and created_by is not distinct from (select public.current_person_id())
    and (person_id = (select public.current_person_id()) or (select public.has_permission('manage_tasks')))
  );
create policy "own entries or task managers update" on public.time_entries for update to authenticated
  using (person_id = (select public.current_person_id()) or (select public.has_permission('manage_tasks')))
  with check (
    (select public.is_member())
    and (person_id = (select public.current_person_id()) or (select public.has_permission('manage_tasks')))
  );
create policy "own entries or task managers delete" on public.time_entries for delete to authenticated
  using (person_id = (select public.current_person_id()) or (select public.has_permission('manage_tasks')));

-- Cumulative hours of a task and of the task with everything below it. Totals only.
create function public.task_hours(p_task_id uuid)
returns table (own_hours numeric, total_hours numeric)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive tree(id, depth) as (
    select t.id, 0 from public.tasks t where t.id = p_task_id and public.is_member()
    union
    select c.id, tree.depth + 1 from public.tasks c join tree on c.parent_task_id = tree.id where tree.depth < 20
  )
  select
    coalesce(sum(e.hours) filter (where e.task_id = p_task_id), 0),
    coalesce(sum(e.hours), 0)
  from tree
  left join public.time_entries e on e.task_id = tree.id;
$$;

revoke execute on function public.task_hours(uuid) from public, anon;
grant execute on function public.task_hours(uuid) to authenticated;
