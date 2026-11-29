-- Candidate suppliers per part request: several possible / alternative companies, one of
-- which is the current supplier (part_requests.company_id, a sourcing field).
--
-- Requester, handler and parts managers may add or remove candidates (can_edit_part_request);
-- choosing the current one stays with the handler / parts managers (part_requests guard).
-- The current supplier is always on the list (trigger below).

create table public.part_suppliers (
  id uuid primary key default gen_random_uuid(),
  part_request_id uuid not null references public.part_requests (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  quoted_unit_price_eur numeric(12, 2) check (quoted_unit_price_eur is null or quoted_unit_price_eur >= 0),
  note text check (note is null or length(note) <= 1000),
  added_by uuid references public.people (id) on delete set null default public.current_person_id(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (part_request_id, company_id)
);

create index part_suppliers_company_idx on public.part_suppliers (company_id);
create trigger part_suppliers_set_updated_at before update on public.part_suppliers
  for each row execute function public.set_updated_at();
alter table public.part_suppliers enable row level security;

create policy "members read part suppliers" on public.part_suppliers for select to authenticated
  using ((select public.is_member()));
create policy "part editors add suppliers" on public.part_suppliers for insert to authenticated
  with check (
    public.can_edit_part_request(part_request_id)
    and added_by is not distinct from (select public.current_person_id())
  );
create policy "part editors update suppliers" on public.part_suppliers for update to authenticated
  using (public.can_edit_part_request(part_request_id))
  with check (public.can_edit_part_request(part_request_id));
create policy "part editors remove suppliers" on public.part_suppliers for delete to authenticated
  using (public.can_edit_part_request(part_request_id));

-- Keep the current supplier on the candidate list.
create function public.part_requests_add_current_supplier()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.company_id is not null and (tg_op = 'INSERT' or new.company_id is distinct from old.company_id) then
    insert into public.part_suppliers (part_request_id, company_id, added_by)
    values (new.id, new.company_id, public.current_person_id())
    on conflict (part_request_id, company_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger part_requests_add_current_supplier
  after insert or update of company_id on public.part_requests
  for each row execute function public.part_requests_add_current_supplier();

revoke execute on function public.part_requests_add_current_supplier() from public, anon, authenticated;

insert into public.part_suppliers (part_request_id, company_id, added_by)
select id, company_id, handler_id from public.part_requests where company_id is not null
on conflict do nothing;
