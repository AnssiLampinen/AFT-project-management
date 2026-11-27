-- A lead position can lead a unit, e.g. the board's "Electrical Manager" leads the
-- Electrical team, and Electrical's "Battery Lead" leads the Battery subteam.
-- The org chart opens the led unit below the lead position.

alter table public.positions
  add column leads_unit_id uuid references public.units (id) on delete set null,
  add constraint positions_lead_not_own_unit check (leads_unit_id is null or leads_unit_id <> unit_id);

-- One leading position per unit keeps "click the lead to open the team" unambiguous.
create unique index positions_leads_unit_key
  on public.positions (leads_unit_id)
  where leads_unit_id is not null;
