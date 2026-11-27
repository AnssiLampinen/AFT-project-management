-- Create (or link) the people row when a member signs in for the first time (SPEC §5.4).
-- Runs after the before-user-created hook has already accepted the email.

create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(new.email);
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_name text := coalesce(
    nullif(trim(v_meta ->> 'full_name'), ''),
    nullif(trim(v_meta ->> 'name'), ''),
    split_part(v_email, '@', 1)
  );
  v_avatar text := coalesce(v_meta ->> 'avatar_url', v_meta ->> 'picture');
begin
  -- Defense in depth: never create people rows for outside emails.
  if not public.is_allowed_email(v_email) then
    return new;
  end if;

  if v_avatar is not null and v_avatar !~ '^https://' then
    v_avatar := null;
  end if;

  -- An admin may have pre-created the row, or the previous auth user was deleted.
  update public.people
  set user_id = new.id,
      avatar_url = coalesce(avatar_url, v_avatar)
  where email = v_email
    and user_id is null;

  if not found then
    insert into public.people (user_id, email, full_name, avatar_url)
    values (new.id, v_email, left(v_name, 200), v_avatar)
    on conflict (email) do nothing;
  end if;

  return new;
end;
$$;

revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
