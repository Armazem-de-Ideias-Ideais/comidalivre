-- pgTAP: limits, automatic review triggers, photos, personal data export, merge.
begin;
set local search_path = public, extensions;
select plan(15);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a1@example.test'),
  ('00000000-0000-0000-0000-0000000000a2', 'a2@example.test'),
  ('00000000-0000-0000-0000-0000000000a3', 'a3@example.test'),
  ('00000000-0000-0000-0000-0000000000a4', 'a4@example.test'),
  ('00000000-0000-0000-0000-0000000000c1', 'mod@example.test');
update public.profiles set role = 'moderator' where id = '00000000-0000-0000-0000-0000000000c1';
create temporary table ids (k text primary key, v uuid);
grant all on ids to anon, authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
insert into ids values ('p', public.create_place('agua-potavel', 'Bebedouro do parque', -29.70, -53.70, 'free'));
insert into ids values ('dup', public.create_place('agua-potavel', 'Bebedouro', -29.70001, -53.70001, 'free'));

select is((select count(*)::int from public.nearby_places(-29.70, -53.70, 25, 'agua-potavel')), 2, 'deduplication finds places within 25 m');

-- new accounts: at most 10 places per 24 h (two already created above)
select lives_ok($$ select public.create_place('agua-potavel', 'Bebedouro ' || g, -29.0 - g * 0.01, -53.0, 'free') from generate_series(1, 8) g $$,
  'up to the daily limit is allowed');
select throws_ok($$ select public.create_place('agua-potavel', 'Mais um', -28.0, -53.0, 'free') $$,
  '54000', 'rate_limited', 'new accounts are limited to 10 places a day');

-- photos must be in the caller's own folder
select throws_ok($$ select public.register_photo((select v from ids where k = 'p'), 'someone-else/x.webp') $$,
  '22023', 'invalid_path', 'photo path outside own folder is refused');
select lives_ok($$ select public.register_photo((select v from ids where k = 'p'), '00000000-0000-0000-0000-0000000000a1/x.webp') $$,
  'photo in own folder is accepted');

select ok((public.export_my_data()->'places') is not null and jsonb_array_length(public.export_my_data()->'places') = 10,
  'personal export lists own places');
select ok(not (public.export_my_data()::text like '%a1@example.test%'), 'personal export holds no email');

-- three different people not finding it opens a review automatically
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', true);
select public.add_observation((select v from ids where k = 'p'), 'not_found', null, current_date + 1);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', true);
select public.add_observation((select v from ids where k = 'p'), 'not_found', null, current_date + 1);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a4', true);
select public.add_observation((select v from ids where k = 'p'), 'not_found', null, current_date + 1);

reset role;
select is((select count(*)::int from public.reports where target_id = (select v from ids where k = 'p') and reason = 'wrong' and reporter_id is null), 1,
  'three not-found observations open an automatic review');
select is((select status::text from public.places where id = (select v from ids where k = 'p')), 'published',
  'not-found reports do not hide the place by themselves');

-- other people cannot read someone else's report
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', true);
select public.report('place', (select v from ids where k = 'dup'), 'duplicate', 'mesmo bebedouro');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', true);
select is((select count(*)::int from public.reports), 0, 'reports are private to reporter and moderators');

-- moderator sees duplicates and merges them
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', true);
select ok(jsonb_array_length(public.moderation_queue()->'duplicates') >= 1, 'queue lists duplicates');
select lives_ok($$ select public.merge_places((select v from ids where k = 'p'), (select v from ids where k = 'dup'), 'Mesmo bebedouro') $$,
  'moderator merges duplicates');
select is((select merged_into from public.places where id = (select v from ids where k = 'dup')), (select v from ids where k = 'p'),
  'merged place points to the kept one');
select throws_ok($$ select public.set_user_role('00000000-0000-0000-0000-0000000000a2', 'moderator', 'promoção') $$,
  '42501', 'admin_only', 'moderators cannot grant roles');

select is((select scientific_name from public.search_species('jabuticaba') limit 1), 'Plinia cauliflora', 'species search matches common names without accents');
select * from finish();
rollback;
