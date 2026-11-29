-- Every team and subteam has a default position ("Member"), so people can be put in a
-- team before they have a specific role. It is created with the unit, can be renamed and
-- described, has no holder limit, and cannot be deleted or moved while the unit exists.

alter table public.positions add column is_default boolean not null default false;

create unique index positions_one_default_per_unit on public.positions (unit_id) where is_default;

alter table public.positions
  add constraint positions_default_not_lead check (not is_default or (not is_lead and leads_unit_id is null));

create function public.units_ensure_default_position()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind in ('team', 'subteam') then
    insert into public.positions (unit_id, title, is_default, sort_order)
    values (new.id, 'Member', true, 1000)
    on conflict (unit_id) where is_default do nothing;
  end if;
  return new;
end;
$$;

create trigger units_ensure_default_position
  after insert or update of kind on public.units
  for each row execute function public.units_ensure_default_position();

-- Deleting a unit takes its default position with it (if nobody ever held it); the
-- position guard below lets that one delete through.
create function public.units_drop_default_position()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('app.deleting_unit', old.id::text, true);
  delete from public.positions p
  where p.unit_id = old.id
    and p.is_default
    and not exists (select 1 from public.assignments a where a.position_id = p.id);
  perform set_config('app.deleting_unit', '', true);
  return old;
end;
$$;

create trigger units_drop_default_position
  before delete on public.units
  for each row execute function public.units_drop_default_position();

-- Existing teams and subteams.
insert into public.positions (unit_id, title, is_default, sort_order)
select u.id, 'Member', true, 1000
from public.units u
where u.kind in ('team', 'subteam')
  and not exists (select 1 from public.positions p where p.unit_id = u.id and p.is_default);

create function public.positions_guard_default()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.is_default and current_setting('app.deleting_unit', true) is distinct from old.unit_id::text then
      raise exception 'The default position of a team can''t be deleted. Rename it instead.'
        using errcode = 'check_violation';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if new.is_default and pg_trigger_depth() = 1 then
      raise exception 'Default positions are created with their team.' using errcode = 'check_violation';
    end if;
    return new;
  end if;
  if new.is_default is distinct from old.is_default then
    raise exception 'A position can''t be made default or non-default.' using errcode = 'check_violation';
  end if;
  if old.is_default and new.unit_id is distinct from old.unit_id then
    raise exception 'The default position stays in its team.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger positions_guard_default
  before insert or update or delete on public.positions
  for each row execute function public.positions_guard_default();

revoke execute on function public.units_ensure_default_position() from public, anon, authenticated;
revoke execute on function public.units_drop_default_position() from public, anon, authenticated;
