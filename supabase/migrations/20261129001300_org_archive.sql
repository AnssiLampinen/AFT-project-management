-- Removing a position or team that someone has held: it can't be deleted (ended assignments
-- are kept as experience), so it is archived instead. Archived rows leave the org chart,
-- tree, lists and pickers but stay readable for past roles on profiles.

alter table public.positions add column archived_at timestamptz;
alter table public.units add column archived_at timestamptz;

create index positions_active_idx on public.positions (unit_id) where archived_at is null;
create index units_active_idx on public.units (parent_id) where archived_at is null;

-- An archived position holds nobody now and leads nothing.
alter table public.positions add constraint positions_archived_leads_nothing
  check (archived_at is null or leads_unit_id is null);

create function public.positions_archive_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.archived_at is not null and old.archived_at is null and exists (
    select 1 from public.assignments a
    where a.position_id = new.id and (a.ended_on is null or a.ended_on > current_date)
  ) then
    raise exception 'End the current assignments first' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger positions_archive_guard before update of archived_at on public.positions
  for each row execute function public.positions_archive_guard();
