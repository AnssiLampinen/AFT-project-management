-- Uncontacted companies: a list every member can add to and browse, grouped by field.
--
-- * companies gains public `field` (industry, free text), `about` (what they could help with)
--   and `created_by`.
-- * Any member may add a company (it starts as 'prospect' = not contacted, via the profile
--   trigger). Editing, owners and moving it into the pipeline stay with partnership editors.
-- * Pipeline status is private, so members learn which companies are not contacted yet
--   through uncontacted_company_ids(), which exposes nothing else.

alter table public.companies
  add column field text check (field is null or length(trim(field)) between 1 and 100),
  add column about text check (about is null or length(about) <= 2000),
  add column created_by uuid references public.people (id) on delete set null default public.current_person_id();

create index companies_field_idx on public.companies (lower(field)) where field is not null;

drop policy "parts and partner managers create companies" on public.companies;
create policy "members add companies as themselves" on public.companies for insert to authenticated
  with check (
    (select public.is_member())
    and created_by is not distinct from (select public.current_person_id())
  );

create function public.uncontacted_company_ids()
returns table (company_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select p.company_id
  from public.company_profiles p
  where public.is_member() and p.status = 'prospect';
$$;

revoke execute on function public.uncontacted_company_ids() from public, anon;
grant execute on function public.uncontacted_company_ids() to authenticated;
