-- Auth helpers used by RLS policies, and the "before user created" auth hook.
-- See docs/SPEC.md §5. Never weaken the domain check.

-- ---------------------------------------------------------------------------
-- Before user created hook
-- Rejects sign-ups from any email outside @aaltoformulateam.fi.
-- Enable in Supabase: Authentication -> Hooks -> Before User Created ->
-- Postgres function public.hook_before_user_created (or via supabase/config.jsonc).
-- ---------------------------------------------------------------------------

create function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
begin
  if public.is_allowed_email(event -> 'user' ->> 'email') then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'Only @aaltoformulateam.fi accounts can sign in to the AFT Portal.'
    )
  );
end;
$$;

revoke execute on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
grant execute on function public.is_allowed_email(text) to supabase_auth_admin;

-- ---------------------------------------------------------------------------
-- RLS helpers
-- security definer so they can read people/permissions without recursing into RLS.
-- All are stable and safe to call from policies as (select public.fn()).
-- ---------------------------------------------------------------------------

-- people.id of the signed-in user, or null if not an active member.
create function public.current_person_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from public.people p
  where p.user_id = auth.uid()
    and p.removed_at is null
    and public.is_allowed_email(auth.jwt() ->> 'email');
$$;

-- True only for a signed-in @aaltoformulateam.fi user with an active people row.
create function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_person_id() is not null;
$$;

-- True if the current member has permission p. 'admin' implies every permission.
create function public.has_permission(p public.app_permission)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.person_permissions pp
    where pp.person_id = public.current_person_id()
      and pp.permission in (p, 'admin')
  );
$$;

-- True if the current member holds a current assignment in a unit of kind 'board'.
-- Used for contact fields with visibility 'board'.
create function public.is_board()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.assignments a
    join public.positions pos on pos.id = a.position_id
    join public.units u on u.id = pos.unit_id
    where a.person_id = public.current_person_id()
      and public.is_current_assignment(a.ended_on)
      and u.kind = 'board'
  );
$$;

revoke execute on function public.current_person_id() from public, anon;
revoke execute on function public.is_member() from public, anon;
revoke execute on function public.has_permission(public.app_permission) from public, anon;
revoke execute on function public.is_board() from public, anon;
grant execute on function public.current_person_id() to authenticated;
grant execute on function public.is_member() to authenticated;
grant execute on function public.has_permission(public.app_permission) to authenticated;
grant execute on function public.is_board() to authenticated;
