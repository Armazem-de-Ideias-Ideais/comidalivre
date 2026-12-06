-- Comida Livre: fixes from the Supabase database advisors (first real project, 2026-12-06).
--
-- 1. current_user_role() and is_moderator() only read public.profiles, which every role
--    may already read (profiles_read using true). They do not need SECURITY DEFINER.
-- 2. RLS policies call auth.uid() and is_moderator() once per statement, not per row
--    (wrapped in a scalar subquery, as Supabase recommends).
-- 3. Covering indexes for foreign keys used when an account is deleted or a profile is
--    shown with its contributions.
--
-- The remaining "SECURITY DEFINER callable by authenticated" warnings are intentional:
-- every write goes through those functions (docs/adr/0002-writes-through-rpc.md), and
-- each one checks the caller with require_user() / require_moderator().

-- 1 ---------------------------------------------------------------------------
alter function public.current_user_role() security invoker;
alter function public.is_moderator() security invoker;

-- 2 ---------------------------------------------------------------------------
alter policy places_read on public.places using (
  status = 'published'
  or (created_by is not null and created_by = (select auth.uid()))
  or (select public.is_moderator())
);
alter policy place_private_read on public.place_private using ((select public.is_moderator()));
alter policy revision_private_read on public.revision_private using ((select public.is_moderator()));
alter policy photos_read on public.photos using (
  (status = 'published' and exists (select 1 from public.places p where p.id = place_id))
  or (author_id is not null and author_id = (select auth.uid()))
  or (select public.is_moderator())
);
alter policy revisions_read on public.revisions using (
  (kind <> 'suggestion' and exists (select 1 from public.places p where p.id = place_id))
  or (author_id is not null and author_id = (select auth.uid()))
  or (select public.is_moderator())
);
alter policy reports_read on public.reports using (
  (reporter_id is not null and reporter_id = (select auth.uid())) or (select public.is_moderator())
);

-- 3 ---------------------------------------------------------------------------
create index if not exists places_created_by_idx on public.places (created_by);
create index if not exists places_merged_into_idx on public.places (merged_into) where merged_into is not null;
create index if not exists place_species_species_idx on public.place_species (species_id);
create index if not exists observations_author_idx on public.observations (author_id);
create index if not exists photos_author_idx on public.photos (author_id);
create index if not exists revisions_author_idx on public.revisions (author_id);
create index if not exists revisions_reviewed_by_idx on public.revisions (reviewed_by);
create index if not exists reports_reporter_idx on public.reports (reporter_id);
create index if not exists reports_resolved_by_idx on public.reports (resolved_by);
create index if not exists moderation_actions_moderator_idx on public.moderation_actions (moderator_id);
