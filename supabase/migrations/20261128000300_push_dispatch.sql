-- Push delivery (SPEC §7 "Notifications"). Server code with the service role claims rows that
-- have not been pushed yet and sends them. Claiming sets pushed_at in the same statement, with
-- SKIP LOCKED, so two dispatchers running at once never send the same notification twice.
-- Rows older than a day are not pushed (they stay in the in-app inbox).

create function public.claim_push_notifications(p_limit integer default 200)
returns table (
  id uuid,
  person_id uuid,
  type public.notification_type,
  title text,
  body text,
  url text
)
language sql
security definer
set search_path = ''
as $$
  update public.notifications n
     set pushed_at = now()
   where n.id in (
     select c.id
     from public.notifications c
     where c.pushed_at is null
       and c.created_at > now() - interval '1 day'
     order by c.created_at
     limit least(greatest(p_limit, 1), 500)
     for update skip locked
   )
  returning n.id, n.person_id, n.type, n.title, n.body, n.url;
$$;

revoke execute on function public.claim_push_notifications(integer) from public, anon, authenticated;
grant execute on function public.claim_push_notifications(integer) to service_role;
