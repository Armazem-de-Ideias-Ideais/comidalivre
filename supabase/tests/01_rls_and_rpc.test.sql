-- pgTAP: row level security and the RPC API. Includes negative tests: what each role must NOT be able to do.
begin;
set local search_path = public, extensions;
select plan(50);

-- ---------------------------------------------------------------- fixtures (as owner)
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bento@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'mod@example.test');
update public.profiles set role = 'moderator' where id = '00000000-0000-0000-0000-00000000000c';
update public.profiles set display_name = 'Ana' where id = '00000000-0000-0000-0000-00000000000a';

select is((select count(*)::int from public.profiles), 3, 'profiles are created for new auth users');

create temporary table ids (k text primary key, v uuid);
grant all on ids to anon, authenticated;

-- ---------------------------------------------------------------- anon
set local role anon;
select set_config('request.jwt.claim.sub', '', true);

select throws_ok($$ insert into public.categories (slug, family, color, icon, resource_kind, i18n) values ('x', 'A', '#000000', 'x', 'x', '{}') $$,
  '42501', null, 'anon cannot insert categories');
select throws_ok($$ select public.create_place('arvores-frutiferas', 'Pitangueira', -29.68, -53.80, 'free') $$,
  '42501', null, 'anon cannot execute create_place');
select is((select count(*)::int from public.place_private), 0, 'anon reads nothing from place_private');
select is((select count(*)::int from public.categories where active), 20, 'anon reads active categories');

-- ---------------------------------------------------------------- Ana creates places
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);

select lives_ok($$ insert into ids values ('tree', public.create_place('arvores-frutiferas', 'Pitangueira da praça', -29.6842, -53.8069, 'free',
                    p_species_ids => array[(select id from public.species where scientific_name = 'Eugenia uniflora')])) $$,
  'contributor creates a post-moderated place');
select lives_ok($$ insert into ids values ('fridge', public.create_place('geladeiras-comunitarias', 'Geladeira da associação', -29.6900, -53.8100, 'hours',
                    p_steward_contact => 'telefone 55 0000-0000', p_steward_aware => true)) $$,
  'contributor creates a pre-moderated place');
select lives_ok($$ insert into ids values ('seedlings', public.create_place('mudas-estacas', 'Mudas de pitanga', -29.6950, -53.8200, 'permission')) $$,
  'contributor creates a place whose category forces approximation');
select throws_ok($$ select public.create_place('fungos', 'Cogumelos', -29.6, -53.8, 'free') $$,
  '22023', 'invalid_category', 'inactive category (fungos) is refused');
select throws_ok($$ select public.create_place('arvores-frutiferas', 'Lugar', 95, -53.8, 'free') $$,
  '22023', 'invalid_coordinates', 'invalid coordinates are refused');
select throws_ok($$ insert into public.places (category_slug, name, geom_public, access) values ('pancs', 'x', 'POINT(0 0)', 'free') $$,
  '42501', null, 'contributor cannot insert places directly');
select throws_ok($$ update public.places set status = 'published' $$, '42501', null, 'contributor cannot update places directly');
select throws_ok($$ select public.moderate_place((select v from ids where k = 'fridge'), 'publish', 'quero publicar') $$,
  '42501', 'moderator_only', 'contributor cannot moderate');
select is((select status::text from public.places where id = (select v from ids where k = 'tree')), 'published', 'post-moderated place is published');
select is((select status::text from public.places where id = (select v from ids where k = 'fridge')), 'pending', 'pre-moderated place waits');
select is((select count(*)::int from public.places where id = (select v from ids where k = 'fridge')), 1, 'author sees own pending place');
select is((select count(*)::int from public.place_private), 0, 'author cannot read exact location table');

-- ---------------------------------------------------------------- precision
reset role;
select ok((select location_precision = 'approx' from public.places where id = (select v from ids where k = 'seedlings')),
  'approx category stores approx precision');
select ok((select st_distance(p.geom_public, pp.geom_exact) between 1 and 400
           from public.places p join public.place_private pp on pp.place_id = p.id
           where p.id = (select v from ids where k = 'seedlings')),
  'approximate public point is moved but stays within ~300 m cell');
select ok((select st_equals(p.geom_public::geometry, pp.geom_exact::geometry)
           from public.places p join public.place_private pp on pp.place_id = p.id
           where p.id = (select v from ids where k = 'tree')),
  'exact place keeps its point');
select ok((select (r.snapshot->>'lat')::float <> -29.6950 from public.revisions r
           where r.place_id = (select v from ids where k = 'seedlings') and r.kind = 'create'),
  'revision snapshot of an approx place holds only the approximate point');

-- ---------------------------------------------------------------- anon visibility
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select is((select count(*)::int from public.places), 2, 'anon sees only published places');
select is((select count(*)::int from public.places_in_bbox(-54, -30, -53, -29)), 2, 'bbox returns published places');
select is((select count(*)::int from public.places_in_bbox(-54, -30, -53, -29, p_families => array['F'])), 0, 'family filter works');
select is((select count(*)::int from public.places_in_bbox(170, -30, -53, -29)), 2, 'antimeridian-crossing bbox still finds places');
select is((select count(*)::int from public.places_in_bbox(170, -30, 175, -29)), 0, 'bbox elsewhere is empty');
select is(public.place_detail((select v from ids where k = 'fridge')), null, 'anon cannot read detail of a pending place');
select is((select count(*)::int from public.export_places()), 2, 'export has only published places');
select is((select count(*)::int from public.search_places('pitanga')), 2, 'search finds by name and by species');
select is((select (public.place_detail((select v from ids where k = 'tree'))->>'confirmations')::int), 0, 'new place starts unconfirmed');

-- ---------------------------------------------------------------- Bento: observation, suggestion, report
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);

select lives_ok($$ select public.add_observation((select v from ids where k = 'tree'), 'ripe', 'cheia de pitangas') $$, 'another person confirms');
select is((select (public.place_detail((select v from ids where k = 'tree'))->>'confirmations')::int), 1, 'confirmation is counted');
select throws_ok($$ select public.add_observation((select v from ids where k = 'tree'), 'exists') $$,
  '54000', 'already_observed_recently', 'one observation per person per place every 12 hours');
select is(public.update_place((select v from ids where k = 'tree'), '{"name": "Pitangueira grande"}', 'nome melhor'), 'suggested',
  'non-author edit becomes a suggestion');
select is((select name from public.places where id = (select v from ids where k = 'tree')), 'Pitangueira da praça', 'suggestion is not applied');
select throws_ok($$ select public.update_place((select v from ids where k = 'tree'), '{"status": "removed"}') $$,
  '22023', 'field_not_editable: status', 'status cannot be changed through edits');

-- ---------------------------------------------------------------- moderator
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true);

select is(jsonb_array_length(public.moderation_queue()->'pending_places'), 1, 'moderator sees the pending place');
select is((public.moderation_queue()->'pending_places'->0->>'steward_contact'), 'telefone 55 0000-0000', 'moderator sees steward contact');
select throws_ok($$ select public.moderate_place((select v from ids where k = 'fridge'), 'publish', '') $$,
  '22023', 'reason_required', 'moderation needs a public reason');
select lives_ok($$ select public.moderate_place((select v from ids where k = 'fridge'), 'publish', 'Responsável confirmado por telefone') $$,
  'moderator publishes');
select lives_ok($$ select public.review_suggestion((select id from public.revisions where kind = 'suggestion'), true, 'Nome confere') $$,
  'moderator accepts the suggestion');
select is((select name from public.places where id = (select v from ids where k = 'tree')), 'Pitangueira grande', 'accepted suggestion is applied');
select lives_ok($$ select public.restore_revision((select id from public.revisions where kind = 'create' and place_id = (select v from ids where k = 'tree')), 'Voltar ao nome original') $$,
  'moderator restores an earlier revision');
select is((select name from public.places where id = (select v from ids where k = 'tree')), 'Pitangueira da praça', 'restore brings back the old name');

-- ---------------------------------------------------------------- privacy report hides at once
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select lives_ok($$ select public.report('place', (select v from ids where k = 'fridge'), 'privacy', 'É a frente da minha casa') $$,
  'privacy report is accepted');

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select is((select count(*)::int from public.places where id = (select v from ids where k = 'fridge')), 0, 'reported place is hidden immediately');
select is((select count(*)::int from public.moderation_actions where automatic and action = 'suspend'), 1, 'automatic suspension is publicly logged');
select throws_ok($$ delete from public.moderation_actions $$, '42501', null, 'audit log cannot be deleted');

-- ---------------------------------------------------------------- account deletion keeps open data, anonymised
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select lives_ok($$ select public.delete_my_account() $$, 'person deletes own account');
reset role;
select is((select count(*)::int from public.places where created_by is null and id = (select v from ids where k = 'tree')), 1,
  'places stay, without author, after account deletion');

select * from finish();
rollback;
