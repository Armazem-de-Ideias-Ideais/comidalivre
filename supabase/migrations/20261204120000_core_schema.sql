-- Comida Livre: core schema (MVP). See docs/ARCHITECTURE.md and docs/PRODUCT_SPEC.md section 10.
-- Public location (possibly approximate) lives in places; exact location and steward contact
-- live in place_private, which no public role can read.

create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('visitor', 'contributor', 'moderator', 'admin');
create type public.moderation_mode as enum ('post', 'pre');
create type public.place_status as enum ('pending', 'published', 'suspended', 'removed');
create type public.location_precision as enum ('exact', 'approx');
create type public.access_type as enum ('free', 'hours', 'permission');
create type public.observation_kind as enum ('exists', 'has_food', 'no_food_now', 'not_found', 'flowering', 'ripe');
create type public.photo_status as enum ('pending', 'published', 'hidden');
create type public.revision_kind as enum ('create', 'edit', 'suggestion', 'moderation', 'restore');
create type public.suggestion_state as enum ('pending', 'accepted', 'rejected');
create type public.report_target as enum ('place', 'photo', 'profile');
create type public.report_reason as enum ('unsafe', 'private_property', 'sensitive_location', 'wrong', 'duplicate', 'abuse', 'privacy');
create type public.report_status as enum ('open', 'resolved', 'dismissed');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 60),
  locale text not null default 'pt-BR' check (locale ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  role public.user_role not null default 'contributor',
  created_at timestamptz not null default now()
);
comment on table public.profiles is 'Public profile. Email stays in auth.users and is never exposed.';

create table public.categories (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  family char(1) not null check (family in ('A', 'B', 'C', 'D', 'E', 'F')),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  icon text not null,
  resource_kind text not null,
  i18n jsonb not null,
  extra_fields jsonb not null default '[]'::jsonb,
  moderation public.moderation_mode not null default 'post',
  default_precision public.location_precision not null default 'exact',
  active boolean not null default true,
  sort smallint not null default 0
);
comment on column public.categories.i18n is '{"pt-BR": {"name": ..., "description": ..., "safety": ...}, "en": {...}, "es": {...}}';

create table public.species (
  id bigint generated always as identity primary key,
  scientific_name text not null unique,
  names jsonb not null default '{}'::jsonb,
  edible_parts text[] not null default '{}',
  safety_warning jsonb,
  months_typical smallint[],
  inat_taxon_id integer,
  gbif_id bigint
);
comment on column public.species.names is '{"pt-BR": ["pitanga"], "en": ["Surinam cherry"], ...}';
comment on column public.species.months_typical is 'Typical fruiting months in southern Brazil (1-12). Hint only; observations win.';

create table public.data_sources (
  id bigint generated always as identity primary key,
  name text not null,
  url text,
  license text not null,
  attribution text not null,
  imported_at timestamptz not null default now()
);

create table public.places (
  id uuid primary key default gen_random_uuid(),
  category_slug text not null references public.categories (slug),
  name text not null check (char_length(name) between 2 and 120),
  description text check (char_length(description) <= 2000),
  description_lang text not null default 'pt-BR',
  geom_public extensions.geography(Point, 4326) not null,
  location_precision public.location_precision not null default 'exact',
  geom_area extensions.geography(Polygon, 4326),
  access public.access_type not null,
  access_notes text check (char_length(access_notes) <= 500),
  opening_hours text check (char_length(opening_hours) <= 255),
  months smallint[] check (months <@ array[1,2,3,4,5,6,7,8,9,10,11,12]::smallint[]),
  country_code char(2),
  subdivision_code text,
  status public.place_status not null default 'pending',
  last_seen_at timestamptz,
  source_id bigint references public.data_sources (id),
  source_ref text,
  license text not null default 'ODbL-1.0',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  merged_into uuid references public.places (id)
);
create index places_geom_public_idx on public.places using gist (geom_public);
create index places_status_idx on public.places (status);
create index places_category_idx on public.places (category_slug);
create index places_name_trgm_idx on public.places using gin (name extensions.gin_trgm_ops);
create unique index places_source_ref_idx on public.places (source_id, source_ref) where source_ref is not null;

create table public.place_private (
  place_id uuid primary key references public.places (id) on delete cascade,
  geom_exact extensions.geography(Point, 4326) not null,
  steward_contact text check (char_length(steward_contact) <= 300),
  steward_aware boolean not null default false
);
comment on table public.place_private is 'Exact coordinates and steward contact. Never readable by anon or regular users.';

create table public.place_species (
  place_id uuid not null references public.places (id) on delete cascade,
  species_id bigint not null references public.species (id),
  approx_quantity smallint check (approx_quantity > 0),
  primary key (place_id, species_id)
);

create table public.observations (
  id bigint generated always as identity primary key,
  place_id uuid not null references public.places (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  kind public.observation_kind not null,
  observed_on date not null default current_date check (observed_on <= current_date + 1),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index observations_place_idx on public.observations (place_id, observed_on desc);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  storage_path text not null unique,
  thumb_path text,
  license text not null default 'CC-BY-SA-4.0',
  status public.photo_status not null default 'published',
  created_at timestamptz not null default now()
);
create index photos_place_idx on public.photos (place_id);

create table public.revisions (
  id bigint generated always as identity primary key,
  place_id uuid not null references public.places (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  kind public.revision_kind not null,
  snapshot jsonb not null,
  summary text check (char_length(summary) <= 500),
  state public.suggestion_state,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind = 'suggestion') = (state is not null))
);
create index revisions_place_idx on public.revisions (place_id, created_at desc);
create index revisions_pending_idx on public.revisions (created_at) where state = 'pending';

create table public.reports (
  id bigint generated always as identity primary key,
  target_type public.report_target not null,
  target_id uuid not null,
  reason public.report_reason not null,
  note text check (char_length(note) <= 1000),
  reporter_id uuid references public.profiles (id) on delete set null,
  status public.report_status not null default 'open',
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index reports_open_idx on public.reports (created_at) where status = 'open';

create table public.moderation_actions (
  id bigint generated always as identity primary key,
  moderator_id uuid references public.profiles (id) on delete set null,
  target_type public.report_target not null,
  target_id uuid not null,
  action text not null,
  public_reason text not null check (char_length(public_reason) between 3 and 1000),
  automatic boolean not null default false,
  created_at timestamptz not null default now()
);
create index moderation_actions_target_idx on public.moderation_actions (target_id, created_at desc);
comment on table public.moderation_actions is 'Append-only audit log. No update or delete for anyone but the database owner.';
