-- Phase 2: notifications (SPEC §7 "Notifications").
-- In-app rows are created by database triggers so every write path notifies the same way.
-- Push delivery is done by server code that sends rows with pushed_at = null.

create type public.notification_type as enum (
  'task_assigned',
  'task_comment',
  'task_status',
  'task_due',
  'part_status',
  'part_new',
  'position_assigned'
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  type public.notification_type not null,
  title text not null check (length(title) <= 300),
  body text check (body is null or length(body) <= 1000),
  url text check (url is null or (url ~ '^/' and length(url) <= 500)), -- in-app path only
  read_at timestamptz,
  pushed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notifications_person_idx on public.notifications (person_id, created_at desc);
create index notifications_unpushed_idx on public.notifications (created_at) where pushed_at is null;
create trigger notifications_set_updated_at before update on public.notifications
  for each row execute function public.set_updated_at();
alter table public.notifications enable row level security;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade default public.current_person_id(),
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  user_agent text check (user_agent is null or length(user_agent) <= 500),
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_subscriptions_person_idx on public.push_subscriptions (person_id);
create trigger push_subscriptions_set_updated_at before update on public.push_subscriptions
  for each row execute function public.set_updated_at();
alter table public.push_subscriptions enable row level security;

create table public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade default public.current_person_id(),
  type public.notification_type not null,
  push_enabled boolean not null default true,
  in_app_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (person_id, type)
);
create trigger notification_preferences_set_updated_at before update on public.notification_preferences
  for each row execute function public.set_updated_at();
alter table public.notification_preferences enable row level security;

-- ---------------------------------------------------------------------------
-- notify(): one place that respects preferences and never notifies the actor
-- ---------------------------------------------------------------------------

create function public.notify(
  p_person_id uuid,
  p_type public.notification_type,
  p_title text,
  p_body text,
  p_url text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_person_id is null
     or p_person_id is not distinct from public.current_person_id()
     or not exists (select 1 from public.people where id = p_person_id and removed_at is null)
     or exists (
       select 1 from public.notification_preferences np
       where np.person_id = p_person_id and np.type = p_type and not np.in_app_enabled
     ) then
    return;
  end if;
  insert into public.notifications (person_id, type, title, body, url)
  values (p_person_id, p_type, left(p_title, 300), left(p_body, 1000), p_url);
end;
$$;

revoke execute on function public.notify(uuid, public.notification_type, text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Event triggers
-- ---------------------------------------------------------------------------

create function public.notify_task_assigned()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
begin
  select title into v_title from public.tasks where id = new.task_id;
  perform public.notify(new.person_id, 'task_assigned', 'Assigned to you: ' || v_title, null, '/tasks/' || new.task_id);
  return new;
end;
$$;

create trigger notify_task_assigned
  after insert on public.task_assignees
  for each row execute function public.notify_task_assigned();

create function public.notify_task_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_task record;
  v_person uuid;
begin
  select id, title, created_by into v_task from public.tasks where id = new.task_id;
  for v_person in
    select person_id from public.task_assignees where task_id = new.task_id
    union
    select v_task.created_by where v_task.created_by is not null
  loop
    perform public.notify(v_person, 'task_comment', 'New comment on: ' || v_task.title, left(new.body, 200), '/tasks/' || new.task_id);
  end loop;
  return new;
end;
$$;

create trigger notify_task_comment
  after insert on public.task_comments
  for each row execute function public.notify_task_comment();

create function public.notify_task_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  for v_person in
    select person_id from public.task_assignees where task_id = new.id
    union
    select new.created_by where new.created_by is not null
  loop
    perform public.notify(
      v_person, 'task_status',
      new.title || ': ' || replace(new.status::text, '_', ' '),
      null, '/tasks/' || new.id
    );
  end loop;
  return new;
end;
$$;

create trigger notify_task_status
  after update of status on public.tasks
  for each row execute function public.notify_task_status();

create function public.notify_part_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.notify(new.handler_id, 'part_new', 'New part request: ' || new.name, null, '/parts/' || new.id);
    return new;
  end if;
  if new.handler_id is distinct from old.handler_id then
    perform public.notify(new.handler_id, 'part_new', 'Part request handed to you: ' || new.name, null, '/parts/' || new.id);
  end if;
  if new.status is distinct from old.status then
    perform public.notify(new.requested_by, 'part_status', new.name || ': ' || new.status::text, null, '/parts/' || new.id);
  end if;
  return new;
end;
$$;

create trigger notify_part_request
  after insert or update on public.part_requests
  for each row execute function public.notify_part_request();

create function public.notify_position_assigned()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
begin
  select title into v_title from public.positions where id = new.position_id;
  perform public.notify(new.person_id, 'position_assigned', 'New position: ' || v_title, null, '/people/' || new.person_id);
  return new;
end;
$$;

create trigger notify_position_assigned
  after insert on public.assignments
  for each row execute function public.notify_position_assigned();

-- Daily job (called by the cron route with the service role): due tomorrow and overdue.
-- At most one task_due notification per person per task per day.
create function public.create_due_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer := 0;
  r record;
begin
  for r in
    select t.id, t.title, t.due_date, a.person_id
    from public.tasks t
    join public.task_assignees a on a.task_id = t.id
    join public.people p on p.id = a.person_id and p.removed_at is null
    where t.status not in ('done', 'cancelled')
      and t.due_date is not null
      and t.due_date <= current_date + 1
      and not exists (
        select 1 from public.notifications n
        where n.person_id = a.person_id
          and n.type = 'task_due'
          and n.url = '/tasks/' || t.id
          and n.created_at >= current_date
      )
      and not exists (
        select 1 from public.notification_preferences np
        where np.person_id = a.person_id and np.type = 'task_due' and not np.in_app_enabled
      )
  loop
    insert into public.notifications (person_id, type, title, url)
    values (
      r.person_id, 'task_due',
      case when r.due_date < current_date then 'Overdue: ' else 'Due tomorrow: ' end || r.title,
      '/tasks/' || r.id
    );
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.create_due_notifications() from public, anon, authenticated;
grant execute on function public.create_due_notifications() to service_role;

-- ---------------------------------------------------------------------------
-- RLS: everything here is private to its owner
-- ---------------------------------------------------------------------------

create policy "members read own notifications" on public.notifications for select to authenticated
  using (person_id = (select public.current_person_id()));
create policy "members mark own notifications read" on public.notifications for update to authenticated
  using (person_id = (select public.current_person_id()))
  with check (person_id = (select public.current_person_id()));
create policy "members delete own notifications" on public.notifications for delete to authenticated
  using (person_id = (select public.current_person_id()));
-- No insert policy: notifications are created by triggers / server jobs.

-- Members may only flip read_at; everything else is fixed.
create function public.notifications_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if (new.person_id, new.type, new.title, new.body, new.url, new.pushed_at, new.created_at)
     is distinct from (old.person_id, old.type, old.title, old.body, old.url, old.pushed_at, old.created_at) then
    raise exception 'Only read status can be changed' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger notifications_guard_update
  before update on public.notifications
  for each row execute function public.notifications_guard_update();

create policy "members manage own push subscriptions" on public.push_subscriptions for all to authenticated
  using (person_id = (select public.current_person_id()))
  with check (person_id = (select public.current_person_id()));

create policy "members manage own notification preferences" on public.notification_preferences for all to authenticated
  using (person_id = (select public.current_person_id()))
  with check (person_id = (select public.current_person_id()));
