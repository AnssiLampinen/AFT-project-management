-- 1) Undo 20261129001300_org_archive (not needed).
drop trigger positions_archive_guard on public.positions;
drop function public.positions_archive_guard();
alter table public.positions drop constraint positions_archived_leads_nothing;
drop index public.positions_active_idx;
drop index public.units_active_idx;
alter table public.positions drop column archived_at;
alter table public.units drop column archived_at;

-- 2) No more automatic default "Member" positions. Teams add a "<Team> Member" position
-- themselves when they want one. Existing defaults that nobody has held (and no onboarding
-- template points to) are removed; the rest stay as ordinary positions.
drop trigger units_ensure_default_position on public.units;
drop trigger units_drop_default_position on public.units;
drop trigger positions_guard_default on public.positions;
drop function public.units_ensure_default_position();
drop function public.units_drop_default_position();
drop function public.positions_guard_default();

delete from public.positions p
where p.is_default
  and not exists (select 1 from public.assignments a where a.position_id = p.id)
  and not exists (select 1 from public.onboarding_templates t where t.position_id = p.id);

alter table public.positions drop constraint positions_default_not_lead;
drop index public.positions_one_default_per_unit;
alter table public.positions drop column is_default;
