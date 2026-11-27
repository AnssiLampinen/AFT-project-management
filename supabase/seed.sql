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

insert into public.positions (unit_id, title, is_lead, max_holders, sort_order)
select u.id, v.title, v.is_lead, v.max_holders, v.sort_order
from (values
  ('board',        'Team Leader',          true,  1,    0),
  ('board',        'Technical Director',   true,  1,    1),
  ('board',        'Business Manager',     true,  1,    2),
  ('mechanical',   'Mechanical Manager',   true,  1,    0),
  ('mechanical',   'Mechanical Engineer',  false, null, 1),
  ('electrical',   'Electrical Manager',   true,  1,    0),
  ('systems-data', 'Systems Lead',         true,  1,    0),
  ('systems-data', 'Data Engineer',        false, null, 1),
  ('battery',      'Battery Lead',         true,  1,    0),
  ('battery',      'Battery Engineer',     false, null, 1),
  ('business',     'Partnerships Manager', true,  1,    0),
  ('business',     'Marketing Coordinator', false, null, 1)
) as v(unit_slug, title, is_lead, max_holders, sort_order)
join public.units u on u.slug = v.unit_slug
where not exists (
  select 1 from public.positions p where p.unit_id = u.id and p.title = v.title
);
