-- Part prices per unit: estimated, actual (what it is really worth) and paid (what we paid;
-- 0 when a partner gives it in kind). The partner's contribution is derived from them:
--   partner_value_eur = (actual unit price − paid unit price) × quantity
-- Replaces estimated_cost_eur and actual_value_eur (totals), converting existing rows.

alter table public.part_requests
  add column estimated_unit_price_eur numeric(12, 2) check (estimated_unit_price_eur is null or estimated_unit_price_eur >= 0),
  add column actual_unit_price_eur numeric(12, 2) check (actual_unit_price_eur is null or actual_unit_price_eur >= 0),
  add column paid_unit_price_eur numeric(12, 2) check (paid_unit_price_eur is null or paid_unit_price_eur >= 0);

-- Old totals become unit prices. The old actual value was what a partner gave us, so for
-- parts with a company the paid price becomes 0 to keep the same partner value.
update public.part_requests set
  estimated_unit_price_eur = round(estimated_cost_eur / quantity, 2),
  actual_unit_price_eur = round(actual_value_eur / quantity, 2),
  paid_unit_price_eur = case when company_id is not null and actual_value_eur is not null then 0 end;

-- The sourcing guard covers the new actual and paid prices (the estimate stays the requester's).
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
    or new.actual_unit_price_eur is distinct from old.actual_unit_price_eur
    or new.paid_unit_price_eur is distinct from old.paid_unit_price_eur
    or new.expected_on is distinct from old.expected_on
  ) then
    raise exception 'Only the handler or a parts manager can change sourcing details'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

alter table public.part_requests
  drop column estimated_cost_eur,
  drop column actual_value_eur;

alter table public.part_requests
  add column estimated_total_eur numeric(14, 2)
    generated always as (round(estimated_unit_price_eur * quantity, 2)) stored,
  add column actual_total_eur numeric(14, 2)
    generated always as (round(actual_unit_price_eur * quantity, 2)) stored,
  add column paid_total_eur numeric(14, 2)
    generated always as (round(paid_unit_price_eur * quantity, 2)) stored,
  -- What the partner gave: the part's real worth minus what we paid. In kind with no paid
  -- price means we paid nothing; otherwise a missing paid price means we paid full price.
  add column partner_value_eur numeric(14, 2) generated always as (
    case
      when company_id is null or actual_unit_price_eur is null then null
      else round(
        greatest(
          actual_unit_price_eur - coalesce(
            paid_unit_price_eur,
            case when sourcing_method = 'partner_in_kind' then 0 else actual_unit_price_eur end
          ),
          0
        ) * quantity,
        2
      )
    end
  ) stored;
