-- Getting started with the portal: per member, whether they have read the portal guide and
-- whether they hid the "Getting Started" card on Home. Private to the member.

create table public.portal_intro (
  person_id uuid primary key references public.people (id) on delete cascade default public.current_person_id(),
  guide_read_at timestamptz,
  dismissed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger portal_intro_set_updated_at before update on public.portal_intro
  for each row execute function public.set_updated_at();
alter table public.portal_intro enable row level security;

create policy "members manage own portal intro" on public.portal_intro for all to authenticated
  using ((select public.is_member()) and person_id = (select public.current_person_id()))
  with check ((select public.is_member()) and person_id = (select public.current_person_id()));
