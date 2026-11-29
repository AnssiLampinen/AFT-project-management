-- Estimated arrival date for ordered parts. A sourcing field: only the handler or a parts
-- manager may set it (part_requests_guard_update).

alter table public.part_requests add column expected_on date;

create or replace function public.part_requests_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.requested_by is distinct from old.requested_by then
    raise exception 'requested_by cannot be changed' using errcode = 'insufficient_privilege';
  end if;
  if not (public.has_permission('manage_parts') or old.handler_id = public.current_person_id()) and (
    new.status is distinct from old.status
    or new.sourcing_method is distinct from old.sourcing_method
    or new.handler_id is distinct from old.handler_id
    or new.company_id is distinct from old.company_id
    or new.actual_value_eur is distinct from old.actual_value_eur
    or new.expected_on is distinct from old.expected_on
  ) then
    raise exception 'Only the handler or a parts manager can change sourcing details'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;
