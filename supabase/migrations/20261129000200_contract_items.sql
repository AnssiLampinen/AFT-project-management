-- In-kind items per partner contract (what the partner gives, estimated unit price and count),
-- and contract document links limited to Google Drive / Docs.
--
-- When a contract has items, its in_kind_value_eur is the sum of the item totals, kept in sync
-- by triggers. Without items the in-kind value is still entered by hand.

alter table public.contracts drop constraint contracts_drive_url_check;
alter table public.contracts add constraint contracts_drive_url_check check (
  drive_url is null
  or (drive_url ~ '^https://(drive|docs)\.google\.com/' and length(drive_url) <= 2000)
);

create table public.contract_items (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 300),
  unit_price_eur numeric(12, 2) not null default 0 check (unit_price_eur >= 0),
  quantity numeric(12, 3) not null default 1 check (quantity > 0),
  total_eur numeric(14, 2) generated always as (round(unit_price_eur * quantity, 2)) stored,
  notes text check (notes is null or length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index contract_items_contract_idx on public.contract_items (contract_id, created_at);
create trigger contract_items_set_updated_at before update on public.contract_items
  for each row execute function public.set_updated_at();
alter table public.contract_items enable row level security;

create policy "partner team reads contract items" on public.contract_items for select to authenticated
  using (public.can_see_company(public.contract_company(contract_id)));
create policy "partner editors add contract items" on public.contract_items for insert to authenticated
  with check (public.can_edit_company(public.contract_company(contract_id)));
create policy "partner editors update contract items" on public.contract_items for update to authenticated
  using (public.can_edit_company(public.contract_company(contract_id)))
  with check (public.can_edit_company(public.contract_company(contract_id)));
create policy "partner editors remove contract items" on public.contract_items for delete to authenticated
  using (public.can_edit_company(public.contract_company(contract_id)));

-- Items stay on their contract.
create function public.contract_items_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.contract_id <> old.contract_id then
    raise exception 'An item cannot be moved to another contract';
  end if;
  return new;
end;
$$;

create trigger contract_items_guard
  before update on public.contract_items
  for each row execute function public.contract_items_guard();

-- A contract with items always carries their sum as its in-kind value.
create function public.contracts_in_kind_from_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sum numeric;
begin
  select sum(total_eur) into v_sum from public.contract_items where contract_id = new.id;
  if v_sum is not null then
    new.in_kind_value_eur := v_sum;
  end if;
  return new;
end;
$$;

create trigger contracts_in_kind_from_items
  before insert or update on public.contracts
  for each row execute function public.contracts_in_kind_from_items();

-- Item changes push the new sum to the contract (0 once the last item is removed).
create function public.contract_items_sync_total()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_contract uuid := coalesce(new.contract_id, old.contract_id);
begin
  update public.contracts
     set in_kind_value_eur = coalesce(
       (select sum(total_eur) from public.contract_items where contract_id = v_contract), 0)
   where id = v_contract;
  return null;
end;
$$;

create trigger contract_items_sync_total
  after insert or update or delete on public.contract_items
  for each row execute function public.contract_items_sync_total();

revoke execute on function public.contracts_in_kind_from_items() from public, anon, authenticated;
revoke execute on function public.contract_items_sync_total() from public, anon, authenticated;
