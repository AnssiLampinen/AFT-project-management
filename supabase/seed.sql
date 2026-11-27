-- Dev seed: PLACEHOLDER unit tree and positions. Edit freely.
-- The repo is public: no real names, emails or partner data here. People are created
-- by signing in; assignments are made in /admin.
-- Idempotent: safe to run more than once (matches on unit slug / position title).

insert into public.units (name, slug, kind, parent_id, sort_order, color, description) values
  ('Board',      'board',      'board', null, 0, '#a40d26', 'Placeholder: team board'),
  ('Mechanical', 'mechanical', 'team',  null, 1, '#2563eb', 'Placeholder: mechanical team'),
  ('Electrical', 'electrical', 'team',  null, 2, '#ca8a04', 'Placeholder: electrical team'),
  ('Business',   'business',   'team',  null, 3, '#16a34a', 'Placeholder: business team')
on conflict (slug) do nothing;

insert into public.units (name, slug, kind, parent_id, sort_order, description)
select v.name, v.slug, 'subteam'::public.unit_kind, parent.id, v.sort_order, v.description
from (values
  ('Systems/Data', 'systems-data', 0, 'Placeholder: systems and data subteam'),
  ('Battery',      'battery',      1, 'Placeholder: battery subteam')
) as v(name, slug, sort_order, description)
cross join (select id from public.units where slug = 'electrical') as parent
on conflict (slug) do nothing;

-- Board positions sit in the board unit; a lead position "leads" a team, which opens
-- below it in the org chart. Subteam leads sit in the parent team.
insert into public.positions (unit_id, title, is_lead, max_holders, sort_order)
select u.id, v.title, v.is_lead, v.max_holders, v.sort_order
from (values
  ('board',        'Team Captain',          true,  1,    0),
  ('board',        'Technical Manager',     true,  1,    1),
  ('board',        'Electrical Manager',    true,  1,    2),
  ('board',        'Marketing Manager',     true,  1,    3),
  ('board',        'Partnerships Manager',  true,  1,    4),
  ('board',        'Operations Manager',    true,  1,    5),
  ('mechanical',   'Mechanical Engineer',   false, null, 0),
  ('electrical',   'Systems Lead',          true,  1,    0),
  ('electrical',   'Battery Lead',          true,  1,    1),
  ('electrical',   'Electrical Engineer',   false, null, 2),
  ('systems-data', 'Data Engineer',         false, null, 0),
  ('battery',      'Battery Engineer',      false, null, 0),
  ('business',     'Marketing Coordinator', false, null, 0)
) as v(unit_slug, title, is_lead, max_holders, sort_order)
join public.units u on u.slug = v.unit_slug
where not exists (
  select 1 from public.positions p where p.unit_id = u.id and p.title = v.title
);

update public.positions p
set leads_unit_id = led.id
from (values
  ('board',      'Technical Manager',    'mechanical'),
  ('board',      'Electrical Manager',   'electrical'),
  ('board',      'Partnerships Manager', 'business'),
  ('electrical', 'Systems Lead',         'systems-data'),
  ('electrical', 'Battery Lead',         'battery')
) as v(unit_slug, title, led_slug)
join public.units owner on owner.slug = v.unit_slug
join public.units led on led.slug = v.led_slug
where p.unit_id = owner.id
  and p.title = v.title
  and p.leads_unit_id is null
  and not exists (select 1 from public.positions x where x.leads_unit_id = led.id);
