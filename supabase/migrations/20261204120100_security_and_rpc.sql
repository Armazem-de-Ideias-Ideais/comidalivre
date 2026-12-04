-- Comida Livre: row level security, helpers and the RPC API.
--
-- Rule of the house: anon and authenticated can only SELECT (filtered by RLS).
-- Every write goes through a SECURITY DEFINER function below, which checks who is
-- calling, applies limits and records revisions / moderation actions.

-- ---------------------------------------------------------------------------
-- Private side table for exact coordinates kept in revision history
-- ---------------------------------------------------------------------------
create table public.revision_private (
  revision_id bigint primary key references public.revisions (id) on delete cascade,
  geom_exact extensions.geography(Point, 4326) not null
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.current_user_role()
returns public.user_role
language sql stable security definer
set search_path = public, pg_temp
as $$
  select case
    when auth.uid() is null then 'visitor'::public.user_role
    else coalesce((select p.role from public.profiles p where p.id = auth.uid()), 'contributor'::public.user_role)
  end
$$;

create or replace function public.is_moderator()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select public.current_user_role() in ('moderator', 'admin')
$$;

-- Snap a point to the centre of a ~300 m cell, so approximate places never reveal
-- the exact spot, not even to someone reading the public API.
create or replace function public.approximate_point(p extensions.geography)
returns extensions.geography
language plpgsql immutable
set search_path = public, extensions, pg_temp
as $$
declare
  lat double precision := st_y(p::geometry);
  lng double precision := st_x(p::geometry);
  lat_step constant double precision := 0.0027;
  lng_step double precision;
  lat_c double precision;
  lng_c double precision;
begin
  lat_c := floor(lat / lat_step) * lat_step + lat_step / 2;
  lng_step := lat_step / greatest(cos(radians(lat_c)), 0.05);
  lng_c := floor(lng / lng_step) * lng_step + lng_step / 2;
  if lng_c > 180 then lng_c := lng_c - 360; end if;
  return st_setsrid(st_makepoint(lng_c, least(greatest(lat_c, -89.9), 89.9)), 4326)::geography;
end
$$;

create or replace function public.make_point(p_lat double precision, p_lng double precision)
returns extensions.geography
language plpgsql immutable
set search_path = public, extensions, pg_temp
as $$
begin
  if p_lat is null or p_lng is null or p_lat < -90 or p_lat > 90 or p_lng < -180 or p_lng > 180 then
    raise exception 'invalid_coordinates' using errcode = '22023';
  end if;
  return st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
end
$$;

create or replace function public.require_user()
returns uuid
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'login_required' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = uid) then
    raise exception 'profile_missing' using errcode = '28000';
  end if;
  return uid;
end
$$;

create or replace function public.require_moderator()
returns uuid
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := public.require_user();
begin
  if not public.is_moderator() then
    raise exception 'moderator_only' using errcode = '42501';
  end if;
  return uid;
end
$$;

-- Public, editable fields of a place (never the exact location).
create or replace function public.place_snapshot(p_place uuid)
returns jsonb
language sql stable security definer
set search_path = public, extensions, pg_temp
as $$
  select jsonb_build_object(
    'category_slug', p.category_slug,
    'name', p.name,
    'description', p.description,
    'access', p.access,
    'access_notes', p.access_notes,
    'opening_hours', p.opening_hours,
    'months', p.months,
    'location_precision', p.location_precision,
    'lat', st_y(p.geom_public::geometry),
    'lng', st_x(p.geom_public::geometry),
    'species_ids', coalesce((select jsonb_agg(ps.species_id order by ps.species_id)
                             from public.place_species ps where ps.place_id = p.id), '[]'::jsonb)
  )
  from public.places p where p.id = p_place
$$;

create or replace function public.log_moderation(
  p_target_type public.report_target, p_target uuid, p_action text, p_reason text, p_automatic boolean default false)
returns void
language sql security definer
set search_path = public, pg_temp
as $$
  insert into public.moderation_actions (moderator_id, target_type, target_id, action, public_reason, automatic)
  values (case when p_automatic then null else auth.uid() end, p_target_type, p_target, p_action, p_reason, p_automatic)
$$;

-- Apply editable fields from a jsonb patch. Location keys: lat/lng (exact, from the editor).
create or replace function public.apply_place_patch(p_place uuid, p_patch jsonb)
returns void
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_precision public.location_precision;
  v_exact extensions.geography;
begin
  if p_patch ? 'category_slug' and not exists (
       select 1 from public.categories c where c.slug = p_patch->>'category_slug' and c.active) then
    raise exception 'invalid_category' using errcode = '22023';
  end if;

  update public.places p set
    category_slug  = coalesce(p_patch->>'category_slug', p.category_slug),
    name           = case when p_patch ? 'name' then p_patch->>'name' else p.name end,
    description    = case when p_patch ? 'description' then nullif(p_patch->>'description', '') else p.description end,
    access         = case when p_patch ? 'access' then (p_patch->>'access')::public.access_type else p.access end,
    access_notes   = case when p_patch ? 'access_notes' then nullif(p_patch->>'access_notes', '') else p.access_notes end,
    opening_hours  = case when p_patch ? 'opening_hours' then nullif(p_patch->>'opening_hours', '') else p.opening_hours end,
    months         = case when not p_patch ? 'months' then p.months
                          when jsonb_typeof(p_patch->'months') <> 'array' then null
                          else (select array_agg(distinct m::smallint order by m::smallint)
                                from jsonb_array_elements_text(p_patch->'months') m) end,
    location_precision = case when p_patch ? 'location_precision'
                          then (p_patch->>'location_precision')::public.location_precision else p.location_precision end,
    updated_at = now()
  where p.id = p_place;

  select p.location_precision into v_precision from public.places p where p.id = p_place;
  -- a category that demands approximation always wins
  if exists (select 1 from public.places p join public.categories c on c.slug = p.category_slug
             where p.id = p_place and c.default_precision = 'approx') then
    v_precision := 'approx';
    update public.places set location_precision = 'approx' where id = p_place;
  end if;

  if p_patch ? 'lat' and p_patch ? 'lng' then
    v_exact := public.make_point((p_patch->>'lat')::double precision, (p_patch->>'lng')::double precision);
    update public.place_private set geom_exact = v_exact where place_id = p_place;
  else
    select geom_exact into v_exact from public.place_private where place_id = p_place;
  end if;

  if v_exact is not null then
    update public.places set geom_public = case when v_precision = 'approx'
                                                then public.approximate_point(v_exact) else v_exact end
    where id = p_place;
  end if;

  if p_patch ? 'species_ids' then
    delete from public.place_species where place_id = p_place;
    if jsonb_typeof(p_patch->'species_ids') <> 'array' then
      return;
    end if;
    insert into public.place_species (place_id, species_id)
    select p_place, s.id from public.species s
    where s.id in (select (x)::bigint from jsonb_array_elements_text(p_patch->'species_ids') x)
    on conflict do nothing;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- New accounts get a profile automatically
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, locale)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'locale', ''), 'pt-BR'))
  on conflict (id) do nothing;
  return new;
end
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row level security: read rules
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.species enable row level security;
alter table public.data_sources enable row level security;
alter table public.places enable row level security;
alter table public.place_private enable row level security;
alter table public.place_species enable row level security;
alter table public.observations enable row level security;
alter table public.photos enable row level security;
alter table public.revisions enable row level security;
alter table public.revision_private enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_actions enable row level security;

create policy profiles_read on public.profiles for select using (true);
create policy categories_read on public.categories for select using (true);
create policy species_read on public.species for select using (true);
create policy data_sources_read on public.data_sources for select using (true);

create policy places_read on public.places for select using (
  status = 'published'
  or (created_by is not null and created_by = auth.uid())
  or public.is_moderator()
);

create policy place_private_read on public.place_private for select using (public.is_moderator());
create policy revision_private_read on public.revision_private for select using (public.is_moderator());

create policy place_species_read on public.place_species for select using (
  exists (select 1 from public.places p where p.id = place_id)
);
create policy observations_read on public.observations for select using (
  exists (select 1 from public.places p where p.id = place_id)
);
create policy photos_read on public.photos for select using (
  (status = 'published' and exists (select 1 from public.places p where p.id = place_id))
  or (author_id is not null and author_id = auth.uid())
  or public.is_moderator()
);
create policy revisions_read on public.revisions for select using (
  (kind <> 'suggestion' and exists (select 1 from public.places p where p.id = place_id))
  or (author_id is not null and author_id = auth.uid())
  or public.is_moderator()
);
create policy reports_read on public.reports for select using (
  (reporter_id is not null and reporter_id = auth.uid()) or public.is_moderator()
);
create policy moderation_actions_read on public.moderation_actions for select using (true);

-- No direct writes from the API roles. Writes go through the functions below.
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke insert, update, delete, truncate on tables from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Read API
-- ---------------------------------------------------------------------------
create or replace function public.places_in_bbox(
  p_west double precision, p_south double precision, p_east double precision, p_north double precision,
  p_families text[] default null,
  p_categories text[] default null,
  p_seen_within_days integer default null,
  p_free_access boolean default false,
  p_month smallint default null,
  p_limit integer default 2000)
returns table (
  id uuid, name text, category_slug text, family char(1), lat double precision, lng double precision,
  location_precision public.location_precision, access public.access_type, last_seen_at timestamptz,
  months smallint[], confirmed boolean)
language sql stable
set search_path = public, extensions, pg_temp
as $$
  with boxes as (
    select st_makeenvelope(p_west, p_south, case when p_west > p_east then 180 else p_east end, p_north, 4326) as env
    union all
    select st_makeenvelope(-180, p_south, p_east, p_north, 4326) where p_west > p_east
  )
  select p.id, p.name, p.category_slug, c.family,
         st_y(p.geom_public::geometry), st_x(p.geom_public::geometry),
         p.location_precision, p.access, p.last_seen_at, p.months,
         exists (select 1 from public.observations o
                 where o.place_id = p.id and o.kind in ('exists', 'has_food', 'no_food_now', 'flowering', 'ripe')
                   and o.author_id is distinct from p.created_by)
  from public.places p
  join public.categories c on c.slug = p.category_slug
  where p.status = 'published'
    and exists (select 1 from boxes b where p.geom_public::geometry && b.env)
    and (p_families is null or c.family = any (p_families))
    and (p_categories is null or p.category_slug = any (p_categories))
    and (p_seen_within_days is null or p.last_seen_at >= now() - make_interval(days => p_seen_within_days))
    and (not p_free_access or p.access = 'free')
    and (p_month is null or p.months @> array[p_month])
  order by p.last_seen_at desc nulls last, p.id
  limit least(greatest(coalesce(p_limit, 2000), 1), 2000)
$$;

-- Aggregated counts for low zoom levels.
create or replace function public.place_grid(
  p_west double precision, p_south double precision, p_east double precision, p_north double precision,
  p_cell double precision, p_families text[] default null)
returns table (lat double precision, lng double precision, total bigint)
language sql stable
set search_path = public, extensions, pg_temp
as $$
  select (floor(st_y(p.geom_public::geometry) / p_cell) + 0.5) * p_cell,
         (floor(st_x(p.geom_public::geometry) / p_cell) + 0.5) * p_cell,
         count(*)
  from public.places p join public.categories c on c.slug = p.category_slug
  where p.status = 'published'
    and p_cell >= 0.01
    and (p.geom_public::geometry && st_makeenvelope(p_west, p_south, case when p_west > p_east then 180 else p_east end, p_north, 4326)
         or (p_west > p_east and p.geom_public::geometry && st_makeenvelope(-180, p_south, p_east, p_north, 4326)))
    and (p_families is null or c.family = any (p_families))
  group by 1, 2
  limit 5000
$$;

create or replace function public.place_detail(p_id uuid)
returns jsonb
language sql stable
set search_path = public, extensions, pg_temp
as $$
  select jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'description', p.description,
    'description_lang', p.description_lang,
    'category', jsonb_build_object('slug', c.slug, 'family', c.family, 'color', c.color, 'icon', c.icon, 'i18n', c.i18n),
    'lat', st_y(p.geom_public::geometry),
    'lng', st_x(p.geom_public::geometry),
    'location_precision', p.location_precision,
    'access', p.access,
    'access_notes', p.access_notes,
    'opening_hours', p.opening_hours,
    'months', p.months,
    'status', p.status,
    'last_seen_at', p.last_seen_at,
    'created_at', p.created_at,
    'updated_at', p.updated_at,
    'license', p.license,
    'is_mine', (p.created_by is not null and p.created_by = auth.uid()),
    'source', (select jsonb_build_object('name', d.name, 'url', d.url, 'license', d.license, 'attribution', d.attribution)
               from public.data_sources d where d.id = p.source_id),
    'species', coalesce((select jsonb_agg(jsonb_build_object(
                  'id', s.id, 'scientific_name', s.scientific_name, 'names', s.names,
                  'edible_parts', s.edible_parts, 'safety_warning', s.safety_warning, 'quantity', ps.approx_quantity))
               from public.place_species ps join public.species s on s.id = ps.species_id
               where ps.place_id = p.id), '[]'::jsonb),
    'confirmations', (select count(distinct o.author_id) from public.observations o
                      where o.place_id = p.id and o.kind in ('exists', 'has_food', 'no_food_now', 'flowering', 'ripe')
                        and o.author_id is distinct from p.created_by),
    'observations', coalesce((select jsonb_agg(x order by x->>'observed_on' desc) from (
                       select jsonb_build_object('kind', o.kind, 'observed_on', o.observed_on, 'note', o.note,
                                                 'author', pr.display_name) x
                       from public.observations o left join public.profiles pr on pr.id = o.author_id
                       where o.place_id = p.id order by o.observed_on desc, o.id desc limit 20) t), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'path', ph.storage_path,
                                         'thumb', ph.thumb_path, 'license', ph.license,
                                         'author', pr.display_name) order by ph.created_at desc)
               from public.photos ph left join public.profiles pr on pr.id = ph.author_id
               where ph.place_id = p.id and ph.status = 'published'), '[]'::jsonb)
  )
  from public.places p join public.categories c on c.slug = p.category_slug
  where p.id = p_id
$$;

create or replace function public.nearby_places(
  p_lat double precision, p_lng double precision, p_radius_m double precision default 25, p_category text default null)
returns table (id uuid, name text, category_slug text, distance_m double precision)
language sql stable
set search_path = public, extensions, pg_temp
as $$
  select p.id, p.name, p.category_slug, st_distance(p.geom_public, public.make_point(p_lat, p_lng))
  from public.places p
  where p.status in ('published', 'pending')
    and st_dwithin(p.geom_public, public.make_point(p_lat, p_lng), least(greatest(p_radius_m, 1), 1000))
    and (p_category is null or p.category_slug = p_category)
  order by 4
  limit 20
$$;

create or replace function public.search_places(p_query text, p_limit integer default 20)
returns table (id uuid, name text, category_slug text, lat double precision, lng double precision, matched text)
language sql stable
set search_path = public, extensions, pg_temp
as $$
  with q as (select '%' || lower(unaccent(trim(p_query))) || '%' as pat)
  select p.id, p.name, p.category_slug, st_y(p.geom_public::geometry), st_x(p.geom_public::geometry),
         case when lower(unaccent(p.name)) like q.pat then 'name' else 'species' end
  from public.places p, q
  where p.status = 'published'
    and char_length(trim(p_query)) >= 2
    and (lower(unaccent(p.name)) like q.pat
         or exists (select 1 from public.place_species ps join public.species s on s.id = ps.species_id
                    where ps.place_id = p.id
                      and (lower(unaccent(s.scientific_name)) like q.pat
                           or lower(unaccent(s.names::text)) like q.pat)))
  order by p.last_seen_at desc nulls last
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

create or replace function public.search_species(p_query text)
returns setof public.species
language sql stable
set search_path = public, extensions, pg_temp
as $$
  select s.* from public.species s
  where char_length(trim(p_query)) >= 2
    and (lower(unaccent(s.scientific_name)) like '%' || lower(unaccent(trim(p_query))) || '%'
         or lower(unaccent(s.names::text)) like '%' || lower(unaccent(trim(p_query))) || '%')
  order by s.scientific_name
  limit 10
$$;

create or replace function public.place_history(p_id uuid)
returns table (id bigint, kind public.revision_kind, summary text, author text, created_at timestamptz,
               state public.suggestion_state, snapshot jsonb)
language sql stable
set search_path = public, pg_temp
as $$
  select r.id, r.kind, r.summary, pr.display_name, r.created_at, r.state, r.snapshot
  from public.revisions r left join public.profiles pr on pr.id = r.author_id
  where r.place_id = p_id
  order by r.created_at desc, r.id desc
  limit 100
$$;

-- Public export (published places only, never private fields).
create or replace function public.export_places()
returns table (
  id uuid, name text, category text, family char(1), lat double precision, lng double precision,
  location_precision public.location_precision, access public.access_type, opening_hours text,
  months smallint[], species text[], last_seen_at timestamptz, updated_at timestamptz,
  license text, source text, source_license text)
language sql stable
set search_path = public, extensions, pg_temp
as $$
  select p.id, p.name, p.category_slug, c.family, st_y(p.geom_public::geometry), st_x(p.geom_public::geometry),
         p.location_precision, p.access, p.opening_hours, p.months,
         (select array_agg(s.scientific_name order by s.scientific_name)
            from public.place_species ps join public.species s on s.id = ps.species_id where ps.place_id = p.id),
         p.last_seen_at, p.updated_at, p.license, d.attribution, d.license
  from public.places p
  join public.categories c on c.slug = p.category_slug
  left join public.data_sources d on d.id = p.source_id
  where p.status = 'published'
  order by p.created_at
$$;

create or replace function public.public_stats()
returns jsonb
language sql stable
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'places', (select count(*) from public.places where status = 'published'),
    'seen_last_90_days', (select count(*) from public.places where status = 'published' and last_seen_at >= now() - interval '90 days'),
    'contributors', (select count(distinct created_by) from public.places where status = 'published' and created_by is not null)
  )
$$;

-- ---------------------------------------------------------------------------
-- Write API (contributors)
-- ---------------------------------------------------------------------------
create or replace function public.create_place(
  p_category text,
  p_name text,
  p_lat double precision,
  p_lng double precision,
  p_access public.access_type,
  p_description text default null,
  p_access_notes text default null,
  p_opening_hours text default null,
  p_months smallint[] default null,
  p_species_ids bigint[] default null,
  p_precision public.location_precision default null,
  p_steward_contact text default null,
  p_steward_aware boolean default false,
  p_lang text default 'pt-BR',
  p_country text default null)
returns uuid
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare
  uid uuid := public.require_user();
  v_cat public.categories;
  v_exact extensions.geography := public.make_point(p_lat, p_lng);
  v_precision public.location_precision;
  v_id uuid;
  v_recent integer;
  v_account_age interval;
  v_rev bigint;
begin
  select * into v_cat from public.categories where slug = p_category and active;
  if not found then
    raise exception 'invalid_category' using errcode = '22023';
  end if;

  select now() - created_at into v_account_age from public.profiles where id = uid;
  select count(*) into v_recent from public.places where created_by = uid and created_at > now() - interval '24 hours';
  if not public.is_moderator() and v_recent >= (case when v_account_age < interval '7 days' then 10 else 50 end) then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  v_precision := case when v_cat.default_precision = 'approx' or p_precision = 'approx'
                      then 'approx'::public.location_precision else 'exact'::public.location_precision end;

  insert into public.places (category_slug, name, description, description_lang, geom_public, location_precision,
                             access, access_notes, opening_hours, months, country_code, status, last_seen_at, created_by)
  values (p_category, trim(p_name), nullif(trim(p_description), ''), coalesce(nullif(p_lang, ''), 'pt-BR'),
          case when v_precision = 'approx' then public.approximate_point(v_exact) else v_exact end,
          v_precision, p_access, nullif(trim(p_access_notes), ''), nullif(trim(p_opening_hours), ''),
          (select array_agg(distinct m order by m) from unnest(p_months) m),
          case when p_country ~ '^[A-Z]{2}$' then p_country end,
          case when v_cat.moderation = 'pre' then 'pending'::public.place_status else 'published'::public.place_status end,
          now(), uid)
  returning id into v_id;

  insert into public.place_private (place_id, geom_exact, steward_contact, steward_aware)
  values (v_id, v_exact, nullif(trim(p_steward_contact), ''), coalesce(p_steward_aware, false));

  if p_species_ids is not null then
    insert into public.place_species (place_id, species_id)
    select v_id, s.id from public.species s where s.id = any (p_species_ids)
    on conflict do nothing;
  end if;

  insert into public.observations (place_id, author_id, kind) values (v_id, uid, 'exists');

  insert into public.revisions (place_id, author_id, kind, snapshot, summary)
  values (v_id, uid, 'create', public.place_snapshot(v_id), 'Cadastro inicial')
  returning id into v_rev;
  insert into public.revision_private (revision_id, geom_exact) values (v_rev, v_exact);

  return v_id;
end
$$;

create or replace function public.add_observation(
  p_place uuid, p_kind public.observation_kind, p_note text default null, p_observed_on date default current_date)
returns bigint
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := public.require_user();
  v_id bigint;
  v_last timestamptz;
  v_not_found integer;
begin
  if not exists (select 1 from public.places where id = p_place and status = 'published') then
    raise exception 'place_not_available' using errcode = '22023';
  end if;
  if p_observed_on > current_date + 1 or p_observed_on < current_date - 365 then
    raise exception 'invalid_date' using errcode = '22023';
  end if;
  if exists (select 1 from public.observations
             where place_id = p_place and author_id = uid and created_at > now() - interval '12 hours') then
    raise exception 'already_observed_recently' using errcode = '54000';
  end if;

  insert into public.observations (place_id, author_id, kind, observed_on, note)
  values (p_place, uid, p_kind, coalesce(p_observed_on, current_date), nullif(trim(p_note), ''))
  returning id into v_id;

  if p_kind <> 'not_found' then
    update public.places
       set last_seen_at = greatest(coalesce(last_seen_at, '-infinity'), coalesce(p_observed_on, current_date)::timestamptz)
     where id = p_place;
  else
    -- Three different people not finding it after the last positive sighting opens a review.
    select last_seen_at into v_last from public.places where id = p_place;
    select count(distinct author_id) into v_not_found from public.observations
     where place_id = p_place and kind = 'not_found' and observed_on >= coalesce(v_last, '-infinity')::date;
    if v_not_found >= 3 and not exists (select 1 from public.reports
             where target_id = p_place and reason = 'wrong' and status = 'open' and reporter_id is null) then
      insert into public.reports (target_type, target_id, reason, note)
      values ('place', p_place, 'wrong', 'Automático: três pessoas não encontraram o lugar.');
    end if;
  end if;
  return v_id;
end
$$;

-- Author and moderators edit directly; anyone else creates a pending suggestion.
create or replace function public.update_place(p_place uuid, p_patch jsonb, p_summary text default null)
returns text
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare
  uid uuid := public.require_user();
  v_place public.places;
  v_allowed text[] := array['category_slug','name','description','access','access_notes','opening_hours',
                            'months','species_ids','lat','lng','location_precision'];
  v_key text;
  v_rev bigint;
  v_cat public.categories;
begin
  select * into v_place from public.places where id = p_place;
  if not found or v_place.status = 'removed' then
    raise exception 'place_not_available' using errcode = '22023';
  end if;
  for v_key in select jsonb_object_keys(p_patch) loop
    if not v_key = any (v_allowed) then
      raise exception 'field_not_editable: %', v_key using errcode = '22023';
    end if;
  end loop;
  if (p_patch ? 'lat') <> (p_patch ? 'lng') then
    raise exception 'invalid_coordinates' using errcode = '22023';
  end if;
  if p_patch ? 'lat' then
    perform public.make_point((p_patch->>'lat')::double precision, (p_patch->>'lng')::double precision);
  end if;

  if v_place.created_by = uid or public.is_moderator() then
    perform public.apply_place_patch(p_place, p_patch);
    if p_patch ? 'category_slug' and not public.is_moderator() then
      select * into v_cat from public.categories where slug = p_patch->>'category_slug';
      if v_cat.moderation = 'pre' and v_place.status = 'published' then
        update public.places set status = 'pending' where id = p_place;
      end if;
    end if;
    insert into public.revisions (place_id, author_id, kind, snapshot, summary)
    values (p_place, uid, 'edit', public.place_snapshot(p_place), coalesce(nullif(trim(p_summary), ''), 'Edição'))
    returning id into v_rev;
    insert into public.revision_private (revision_id, geom_exact)
    select v_rev, geom_exact from public.place_private where place_id = p_place;
    return 'applied';
  end if;

  if v_place.status <> 'published' then
    raise exception 'place_not_available' using errcode = '22023';
  end if;
  if (select count(*) from public.revisions where author_id = uid and kind = 'suggestion'
        and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  -- The suggestion keeps the proposed patch; proposed coordinates go to the private side table.
  insert into public.revisions (place_id, author_id, kind, snapshot, summary, state)
  values (p_place, uid, 'suggestion', p_patch - 'lat' - 'lng', coalesce(nullif(trim(p_summary), ''), 'Sugestão'), 'pending')
  returning id into v_rev;
  if p_patch ? 'lat' then
    insert into public.revision_private (revision_id, geom_exact)
    values (v_rev, public.make_point((p_patch->>'lat')::double precision, (p_patch->>'lng')::double precision));
  end if;
  return 'suggested';
end
$$;

create or replace function public.report(
  p_target_type public.report_target, p_target uuid, p_reason public.report_reason, p_note text default null)
returns bigint
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := public.require_user();
  v_id bigint;
begin
  if (select count(*) from public.reports where reporter_id = uid and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  if p_target_type = 'place' and not exists (select 1 from public.places where id = p_target) then
    raise exception 'target_not_found' using errcode = '22023';
  elsif p_target_type = 'photo' and not exists (select 1 from public.photos where id = p_target) then
    raise exception 'target_not_found' using errcode = '22023';
  elsif p_target_type = 'profile' and not exists (select 1 from public.profiles where id = p_target) then
    raise exception 'target_not_found' using errcode = '22023';
  end if;

  insert into public.reports (target_type, target_id, reason, note, reporter_id)
  values (p_target_type, p_target, p_reason, nullif(trim(p_note), ''), uid)
  returning id into v_id;

  -- Risk, privacy and property reports hide the place at once, before any review.
  if p_target_type = 'place' and p_reason in ('unsafe', 'privacy', 'sensitive_location', 'private_property') then
    update public.places set status = 'suspended', updated_at = now() where id = p_target and status = 'published';
    if found then
      perform public.log_moderation('place', p_target, 'suspend',
        'Suspensão preventiva automática após denúncia (' || p_reason || '). Aguarda revisão.', true);
    end if;
  elsif p_target_type = 'photo' and p_reason in ('privacy', 'abuse', 'unsafe') then
    update public.photos set status = 'hidden' where id = p_target and status = 'published';
    if found then
      perform public.log_moderation('photo', p_target, 'hide',
        'Foto ocultada automaticamente após denúncia (' || p_reason || '). Aguarda revisão.', true);
    end if;
  end if;
  return v_id;
end
$$;

create or replace function public.register_photo(p_place uuid, p_storage_path text, p_thumb_path text default null)
returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := public.require_user();
  v_id uuid;
begin
  if not exists (select 1 from public.places where id = p_place and (status = 'published' or created_by = uid)) then
    raise exception 'place_not_available' using errcode = '22023';
  end if;
  -- Uploads must live in the caller's own folder: photos/<uid>/...
  if split_part(p_storage_path, '/', 1) <> uid::text
     or (p_thumb_path is not null and split_part(p_thumb_path, '/', 1) <> uid::text) then
    raise exception 'invalid_path' using errcode = '22023';
  end if;
  if (select count(*) from public.photos where author_id = uid and created_at > now() - interval '24 hours') >= 30 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  insert into public.photos (place_id, author_id, storage_path, thumb_path)
  values (p_place, uid, p_storage_path, p_thumb_path)
  returning id into v_id;
  return v_id;
end
$$;

create or replace function public.set_my_profile(p_display_name text, p_locale text default null)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := public.require_user();
begin
  update public.profiles
     set display_name = nullif(trim(p_display_name), ''),
         locale = coalesce(nullif(p_locale, ''), locale)
   where id = uid;
end
$$;

create or replace function public.export_my_data()
returns jsonb
language sql stable security definer
set search_path = public, extensions, pg_temp
as $$
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'places', coalesce((select jsonb_agg(public.place_snapshot(pl.id) || jsonb_build_object('id', pl.id, 'status', pl.status, 'created_at', pl.created_at))
                        from public.places pl where pl.created_by = auth.uid()), '[]'::jsonb),
    'observations', coalesce((select jsonb_agg(to_jsonb(o) - 'author_id') from public.observations o where o.author_id = auth.uid()), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(to_jsonb(ph) - 'author_id') from public.photos ph where ph.author_id = auth.uid()), '[]'::jsonb),
    'revisions', coalesce((select jsonb_agg(to_jsonb(r) - 'author_id') from public.revisions r where r.author_id = auth.uid()), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(to_jsonb(rp) - 'reporter_id') from public.reports rp where rp.reporter_id = auth.uid()), '[]'::jsonb)
  )
  where auth.uid() is not null
$$;

-- Deletes the account. Public contributions stay, anonymised, under ODbL / CC BY-SA
-- (stated in the privacy page and terms). Steward contacts the person typed are erased.
create or replace function public.delete_my_account()
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := public.require_user();
begin
  update public.place_private pp set steward_contact = null
   from public.places p where p.id = pp.place_id and p.created_by = uid;
  delete from auth.users where id = uid;
end
$$;

-- ---------------------------------------------------------------------------
-- Moderation API
-- ---------------------------------------------------------------------------
create or replace function public.moderate_place(p_place uuid, p_action text, p_reason text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := public.require_moderator();
  v_status public.place_status;
begin
  v_status := case p_action
    when 'publish' then 'published'
    when 'suspend' then 'suspended'
    when 'remove' then 'removed'
    else null end;
  if v_status is null then
    raise exception 'invalid_action' using errcode = '22023';
  end if;
  if coalesce(char_length(trim(p_reason)), 0) < 3 then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  update public.places set status = v_status, updated_at = now() where id = p_place;
  if not found then
    raise exception 'target_not_found' using errcode = '22023';
  end if;
  insert into public.revisions (place_id, author_id, kind, snapshot, summary)
  values (p_place, uid, 'moderation', public.place_snapshot(p_place) || jsonb_build_object('status', v_status), trim(p_reason));
  perform public.log_moderation('place', p_place, p_action, trim(p_reason));
end
$$;

create or replace function public.set_photo_status(p_photo uuid, p_status public.photo_status, p_reason text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := public.require_moderator();
begin
  if coalesce(char_length(trim(p_reason)), 0) < 3 then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  update public.photos set status = p_status where id = p_photo;
  if not found then
    raise exception 'target_not_found' using errcode = '22023';
  end if;
  perform public.log_moderation('photo', p_photo, 'photo_' || p_status, trim(p_reason));
end
$$;

create or replace function public.review_suggestion(p_revision bigint, p_accept boolean, p_reason text)
returns void
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare
  uid uuid := public.require_moderator();
  v_rev public.revisions;
  v_patch jsonb;
  v_exact extensions.geography;
  v_new bigint;
begin
  select * into v_rev from public.revisions where id = p_revision and kind = 'suggestion' and state = 'pending' for update;
  if not found then
    raise exception 'suggestion_not_found' using errcode = '22023';
  end if;
  if coalesce(char_length(trim(p_reason)), 0) < 3 then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  update public.revisions set state = case when p_accept then 'accepted'::public.suggestion_state else 'rejected'::public.suggestion_state end,
         reviewed_by = uid, reviewed_at = now()
   where id = p_revision;

  if p_accept then
    v_patch := v_rev.snapshot;
    select geom_exact into v_exact from public.revision_private where revision_id = p_revision;
    if v_exact is not null then
      v_patch := v_patch || jsonb_build_object('lat', st_y(v_exact::geometry), 'lng', st_x(v_exact::geometry));
    end if;
    perform public.apply_place_patch(v_rev.place_id, v_patch);
    insert into public.revisions (place_id, author_id, kind, snapshot, summary)
    values (v_rev.place_id, uid, 'edit', public.place_snapshot(v_rev.place_id), 'Sugestão aceita: ' || trim(p_reason))
    returning id into v_new;
    insert into public.revision_private (revision_id, geom_exact)
    select v_new, geom_exact from public.place_private where place_id = v_rev.place_id;
  end if;
  perform public.log_moderation('place', v_rev.place_id,
    case when p_accept then 'accept_suggestion' else 'reject_suggestion' end, trim(p_reason));
end
$$;

create or replace function public.restore_revision(p_revision bigint, p_reason text)
returns void
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare
  uid uuid := public.require_moderator();
  v_rev public.revisions;
  v_patch jsonb;
  v_exact extensions.geography;
  v_new bigint;
begin
  select * into v_rev from public.revisions where id = p_revision and kind in ('create', 'edit', 'restore');
  if not found then
    raise exception 'revision_not_found' using errcode = '22023';
  end if;
  if coalesce(char_length(trim(p_reason)), 0) < 3 then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  v_patch := v_rev.snapshot - 'lat' - 'lng';
  select geom_exact into v_exact from public.revision_private where revision_id = p_revision;
  if v_exact is not null then
    v_patch := v_patch || jsonb_build_object('lat', st_y(v_exact::geometry), 'lng', st_x(v_exact::geometry));
  end if;
  perform public.apply_place_patch(v_rev.place_id, v_patch);
  insert into public.revisions (place_id, author_id, kind, snapshot, summary)
  values (v_rev.place_id, uid, 'restore', public.place_snapshot(v_rev.place_id),
          'Restaurada a versão de ' || to_char(v_rev.created_at, 'YYYY-MM-DD HH24:MI') || ': ' || trim(p_reason))
  returning id into v_new;
  insert into public.revision_private (revision_id, geom_exact)
  select v_new, geom_exact from public.place_private where place_id = v_rev.place_id;
  perform public.log_moderation('place', v_rev.place_id, 'restore_revision', trim(p_reason));
end
$$;

create or replace function public.merge_places(p_keep uuid, p_drop uuid, p_reason text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := public.require_moderator();
begin
  if p_keep = p_drop or not exists (select 1 from public.places where id = p_keep)
     or not exists (select 1 from public.places where id = p_drop) then
    raise exception 'invalid_merge' using errcode = '22023';
  end if;
  if coalesce(char_length(trim(p_reason)), 0) < 3 then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  update public.observations set place_id = p_keep where place_id = p_drop;
  update public.photos set place_id = p_keep where place_id = p_drop;
  insert into public.place_species (place_id, species_id, approx_quantity)
  select p_keep, species_id, approx_quantity from public.place_species where place_id = p_drop
  on conflict do nothing;
  update public.places k set last_seen_at = greatest(k.last_seen_at, d.last_seen_at), updated_at = now()
    from public.places d where k.id = p_keep and d.id = p_drop;
  update public.places set status = 'removed', merged_into = p_keep, updated_at = now() where id = p_drop;
  perform public.log_moderation('place', p_drop, 'merge_into:' || p_keep, trim(p_reason));
end
$$;

create or replace function public.resolve_report(p_report bigint, p_status public.report_status, p_reason text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := public.require_moderator();
  v_rep public.reports;
begin
  if p_status = 'open' then
    raise exception 'invalid_status' using errcode = '22023';
  end if;
  if coalesce(char_length(trim(p_reason)), 0) < 3 then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  update public.reports set status = p_status, resolved_by = uid, resolved_at = now()
   where id = p_report and status = 'open'
  returning * into v_rep;
  if not found then
    raise exception 'report_not_found' using errcode = '22023';
  end if;
  perform public.log_moderation(v_rep.target_type, v_rep.target_id, 'report_' || p_status, trim(p_reason));
end
$$;

create or replace function public.set_user_role(p_user uuid, p_role public.user_role, p_reason text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := public.require_user();
begin
  if public.current_user_role() <> 'admin' then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  if coalesce(char_length(trim(p_reason)), 0) < 3 then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  update public.profiles set role = p_role where id = p_user;
  if not found then
    raise exception 'target_not_found' using errcode = '22023';
  end if;
  perform public.log_moderation('profile', p_user, 'role_' || p_role, trim(p_reason));
end
$$;

-- Everything a moderator needs for the queue, in one call.
create or replace function public.moderation_queue()
returns jsonb
language plpgsql stable security definer
set search_path = public, extensions, pg_temp
as $$
begin
  perform public.require_moderator();
  return jsonb_build_object(
    'pending_places', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'category_slug', p.category_slug, 'family', c.family,
        'created_at', p.created_at, 'description', p.description, 'access', p.access,
        'opening_hours', p.opening_hours, 'location_precision', p.location_precision,
        'lat', st_y(p.geom_public::geometry), 'lng', st_x(p.geom_public::geometry),
        'steward_aware', pp.steward_aware, 'steward_contact', pp.steward_contact,
        'author', pr.display_name,
        'author_new', (pr.created_at > now() - interval '7 days'),
        'nearby', (select count(*) from public.places o where o.id <> p.id and o.status in ('published','pending')
                   and st_dwithin(o.geom_public, p.geom_public, 25)))
        order by p.created_at)
      from public.places p join public.categories c on c.slug = p.category_slug
      left join public.place_private pp on pp.place_id = p.id
      left join public.profiles pr on pr.id = p.created_by
      where p.status = 'pending'), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'target_type', r.target_type, 'target_id', r.target_id, 'reason', r.reason, 'note', r.note,
        'created_at', r.created_at,
        'place_name', (select name from public.places where id = r.target_id),
        'place_status', (select status from public.places where id = r.target_id)) order by r.created_at)
      from public.reports r where r.status = 'open'), '[]'::jsonb),
    'suggestions', coalesce((select jsonb_agg(jsonb_build_object(
        'id', rv.id, 'place_id', rv.place_id, 'place_name', p.name, 'patch', rv.snapshot,
        'current', public.place_snapshot(rv.place_id),
        'moves_location', exists (select 1 from public.revision_private x where x.revision_id = rv.id),
        'summary', rv.summary, 'author', pr.display_name, 'created_at', rv.created_at) order by rv.created_at)
      from public.revisions rv join public.places p on p.id = rv.place_id
      left join public.profiles pr on pr.id = rv.author_id
      where rv.kind = 'suggestion' and rv.state = 'pending'), '[]'::jsonb),
    'duplicates', coalesce((select jsonb_agg(jsonb_build_object(
        'a', a.id, 'a_name', a.name, 'b', b.id, 'b_name', b.name, 'category_slug', a.category_slug,
        'distance_m', round(st_distance(a.geom_public, b.geom_public)::numeric, 1)))
      from public.places a join public.places b
        on a.id < b.id and a.category_slug = b.category_slug and st_dwithin(a.geom_public, b.geom_public, 25)
      where a.status in ('published','pending') and b.status in ('published','pending')), '[]'::jsonb)
  );
end
$$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.current_user_role(), public.is_moderator(),
  public.places_in_bbox(double precision, double precision, double precision, double precision, text[], text[], integer, boolean, smallint, integer),
  public.place_grid(double precision, double precision, double precision, double precision, double precision, text[]),
  public.place_detail(uuid),
  public.nearby_places(double precision, double precision, double precision, text),
  public.search_places(text, integer),
  public.search_species(text),
  public.place_history(uuid),
  public.export_places(),
  public.public_stats(),
  public.approximate_point(extensions.geography),
  public.make_point(double precision, double precision)
to anon, authenticated;

grant execute on function
  public.create_place(text, text, double precision, double precision, public.access_type, text, text, text, smallint[], bigint[], public.location_precision, text, boolean, text, text),
  public.add_observation(uuid, public.observation_kind, text, date),
  public.update_place(uuid, jsonb, text),
  public.report(public.report_target, uuid, public.report_reason, text),
  public.register_photo(uuid, text, text),
  public.set_my_profile(text, text),
  public.export_my_data(),
  public.delete_my_account(),
  public.moderate_place(uuid, text, text),
  public.set_photo_status(uuid, public.photo_status, text),
  public.review_suggestion(bigint, boolean, text),
  public.restore_revision(bigint, text),
  public.merge_places(uuid, uuid, text),
  public.resolve_report(bigint, public.report_status, text),
  public.set_user_role(uuid, public.user_role, text),
  public.moderation_queue()
to authenticated;
