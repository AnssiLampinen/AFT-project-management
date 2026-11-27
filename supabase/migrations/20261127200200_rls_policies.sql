-- Row level security for people and org tables.
-- Default: readable by members, writable per permission (docs/SPEC.md §2, §7).
-- Helper calls are wrapped in (select ...) so Postgres evaluates them once per query.

-- ---------------------------------------------------------------------------
-- Table privileges (defense in depth on top of RLS)
-- ---------------------------------------------------------------------------

-- Nothing in the portal is public: anon gets no table access at all.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;

-- TRUNCATE bypasses RLS; REFERENCES and TRIGGER are never needed by API users.
revoke truncate, references, trigger on all tables in schema public from authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated;

-- ---------------------------------------------------------------------------
-- people
-- ---------------------------------------------------------------------------

create policy "members read active people; admins also read removed"
  on public.people for select to authenticated
  using (
    (select public.is_member())
    and (removed_at is null or (select public.has_permission('admin')))
  );

create policy "admins create people"
  on public.people for insert to authenticated
  with check ((select public.has_permission('admin')));

create policy "members update themselves; admins update anyone"
  on public.people for update to authenticated
  using (
    (select public.is_member())
    and (user_id = (select auth.uid()) or (select public.has_permission('admin')))
  )
  with check (
    (select public.is_member())
    and (user_id = (select auth.uid()) or (select public.has_permission('admin')))
  );

create policy "admins delete people"
  on public.people for delete to authenticated
  using ((select public.has_permission('admin')));

-- Column-level rules RLS cannot express. Requests without auth.uid() (service role,
-- auth triggers, migrations) are trusted and skip these checks.
create function public.people_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if new.user_id is distinct from old.user_id then
    raise exception 'user_id cannot be changed' using errcode = 'insufficient_privilege';
  end if;

  if not public.has_permission('admin') then
    if new.email is distinct from old.email then
      raise exception 'Only admins can change email' using errcode = 'insufficient_privilege';
    end if;
    if new.removed_at is distinct from old.removed_at then
      raise exception 'Only admins can remove or restore members' using errcode = 'insufficient_privilege';
    end if;
  end if;

  return new;
end;
$$;

create trigger people_guard_update
  before update on public.people
  for each row execute function public.people_guard_update();

-- ---------------------------------------------------------------------------
-- person_contact_fields: owner manages; others see per visibility
-- ---------------------------------------------------------------------------

create policy "contact fields visible per visibility setting"
  on public.person_contact_fields for select to authenticated
  using (
    (select public.is_member())
    and (
      person_id = (select public.current_person_id())
      or visibility = 'all_members'
      or (visibility = 'board' and (select public.is_board()))
    )
  );

create policy "members add own contact fields"
  on public.person_contact_fields for insert to authenticated
  with check (person_id = (select public.current_person_id()));

create policy "members update own contact fields"
  on public.person_contact_fields for update to authenticated
  using (person_id = (select public.current_person_id()))
  with check (person_id = (select public.current_person_id()));

create policy "members delete own contact fields"
  on public.person_contact_fields for delete to authenticated
  using (person_id = (select public.current_person_id()));

-- ---------------------------------------------------------------------------
-- person_permissions: admins manage; members see their own
-- ---------------------------------------------------------------------------

create policy "members read own permissions; admins read all"
  on public.person_permissions for select to authenticated
  using (
    person_id = (select public.current_person_id())
    or (select public.has_permission('admin'))
  );

create policy "admins grant permissions"
  on public.person_permissions for insert to authenticated
  with check ((select public.has_permission('admin')));

create policy "admins revoke permissions"
  on public.person_permissions for delete to authenticated
  using ((select public.has_permission('admin')));

-- No update policy: revoke and re-grant instead.

-- granted_by always records who actually granted it.
create function public.person_permissions_set_granted_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.granted_by := public.current_person_id();
  end if;
  return new;
end;
$$;

create trigger person_permissions_set_granted_by
  before insert on public.person_permissions
  for each row execute function public.person_permissions_set_granted_by();

-- Never leave the portal without an active admin.
create function public.has_other_active_admin(excluded_person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.person_permissions pp
    join public.people p on p.id = pp.person_id
    where pp.permission = 'admin'
      and pp.person_id <> excluded_person
      and p.removed_at is null
  );
$$;

-- Called from triggers that run as the requesting user, so authenticated needs execute.
revoke execute on function public.has_other_active_admin(uuid) from public, anon;
grant execute on function public.has_other_active_admin(uuid) to authenticated;

create function public.person_permissions_keep_last_admin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.permission = 'admin' and not public.has_other_active_admin(old.person_id) then
    raise exception 'Cannot revoke the last admin' using errcode = 'check_violation';
  end if;
  return old;
end;
$$;

create trigger person_permissions_keep_last_admin
  before delete on public.person_permissions
  for each row execute function public.person_permissions_keep_last_admin();

create function public.people_keep_last_admin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.removed_at is null
     and new.removed_at is not null
     and exists (
       select 1 from public.person_permissions
       where person_id = old.id and permission = 'admin'
     )
     and not public.has_other_active_admin(old.id) then
    raise exception 'Cannot remove the last admin' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger people_keep_last_admin
  before update of removed_at on public.people
  for each row execute function public.people_keep_last_admin();

-- ---------------------------------------------------------------------------
-- units, positions, unit_partner_owners: members read; manage_org writes
-- ---------------------------------------------------------------------------

create policy "members read units"
  on public.units for select to authenticated
  using ((select public.is_member()));

create policy "org managers create units"
  on public.units for insert to authenticated
  with check ((select public.has_permission('manage_org')));

create policy "org managers update units"
  on public.units for update to authenticated
  using ((select public.has_permission('manage_org')))
  with check ((select public.has_permission('manage_org')));

create policy "org managers delete units"
  on public.units for delete to authenticated
  using ((select public.has_permission('manage_org')));

create policy "members read positions"
  on public.positions for select to authenticated
  using ((select public.is_member()));

create policy "org managers create positions"
  on public.positions for insert to authenticated
  with check ((select public.has_permission('manage_org')));

create policy "org managers update positions"
  on public.positions for update to authenticated
  using ((select public.has_permission('manage_org')))
  with check ((select public.has_permission('manage_org')));

create policy "org managers delete positions"
  on public.positions for delete to authenticated
  using ((select public.has_permission('manage_org')));

create policy "members read unit partner owners"
  on public.unit_partner_owners for select to authenticated
  using ((select public.is_member()));

create policy "org managers add unit partner owners"
  on public.unit_partner_owners for insert to authenticated
  with check ((select public.has_permission('manage_org')));

create policy "org managers update unit partner owners"
  on public.unit_partner_owners for update to authenticated
  using ((select public.has_permission('manage_org')))
  with check ((select public.has_permission('manage_org')));

create policy "org managers remove unit partner owners"
  on public.unit_partner_owners for delete to authenticated
  using ((select public.has_permission('manage_org')));

-- ---------------------------------------------------------------------------
-- assignments: members read; manage_org assigns and ends; only admins delete
-- (ended assignments are kept as experience; delete is for correcting mistakes)
-- ---------------------------------------------------------------------------

create policy "members read assignments"
  on public.assignments for select to authenticated
  using ((select public.is_member()));

create policy "org managers create assignments"
  on public.assignments for insert to authenticated
  with check ((select public.has_permission('manage_org')));

create policy "org managers update assignments"
  on public.assignments for update to authenticated
  using ((select public.has_permission('manage_org')))
  with check ((select public.has_permission('manage_org')));

create policy "admins delete assignments"
  on public.assignments for delete to authenticated
  using ((select public.has_permission('admin')));
