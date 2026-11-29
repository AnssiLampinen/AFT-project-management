-- Onboarding steps may link to a page in the portal itself (e.g. /guide), not only to
-- https:// links. The portal guide becomes a step in the onboarding checklist, so its
-- separate "read" flag goes away.

alter table public.onboarding_template_items drop constraint onboarding_template_items_link_url_check;
alter table public.onboarding_template_items add constraint onboarding_template_items_link_url_check
  check (link_url is null or ((link_url ~ '^https://' or link_url ~ '^/[A-Za-z0-9]') and length(link_url) <= 2000));

alter table public.onboarding_checklist_items drop constraint onboarding_checklist_items_link_url_check;
alter table public.onboarding_checklist_items add constraint onboarding_checklist_items_link_url_check
  check (link_url is null or ((link_url ~ '^https://' or link_url ~ '^/[A-Za-z0-9]') and length(link_url) <= 2000));

alter table public.portal_intro drop column guide_read_at;
