-- Link in-kind contract items to inventory items.
--
-- The link is set on the contract item by partnership editors (contract_items RLS). Several
-- contract items (e.g. the same cells over two seasons) may point at one inventory item.
-- Members see which partner an inventory item came from through inventory_item_partners(),
-- which exposes only the company, never prices or the contract.

alter table public.contract_items
  add column inventory_item_id uuid references public.inventory_items (id) on delete set null;

create index contract_items_inventory_idx on public.contract_items (inventory_item_id)
  where inventory_item_id is not null;

create function public.inventory_item_partners(p_item_id uuid)
returns table (company_id uuid, company_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct co.id, co.name
  from public.contract_items ci
  join public.contracts ct on ct.id = ci.contract_id
  join public.companies co on co.id = ct.company_id
  where public.is_member()
    and ci.inventory_item_id = p_item_id
    and ct.status in ('signed', 'ended')
  order by co.name;
$$;

revoke execute on function public.inventory_item_partners(uuid) from public, anon;
grant execute on function public.inventory_item_partners(uuid) to authenticated;
