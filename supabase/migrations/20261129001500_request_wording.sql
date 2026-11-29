-- Requests can be for anything (parts, tools, ...): notification titles say "request".
create or replace function public.notify_part_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.notify(new.handler_id, 'part_new', 'New request: ' || new.name, null, '/parts/' || new.id);
    return new;
  end if;
  if new.handler_id is distinct from old.handler_id then
    perform public.notify(new.handler_id, 'part_new', 'Request handed to you: ' || new.name, null, '/parts/' || new.id);
  end if;
  if new.status is distinct from old.status then
    perform public.notify(new.requested_by, 'part_status', new.name || ': ' || new.status::text, null, '/parts/' || new.id);
  end if;
  return new;
end;
$$;
