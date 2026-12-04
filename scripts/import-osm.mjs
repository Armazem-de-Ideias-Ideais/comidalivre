#!/usr/bin/env node
// Builds a REVIEWABLE import of OpenStreetMap features for one city (default: Santa Maria, RS).
//
//   node scripts/import-osm.mjs                       # Santa Maria (RS)
//   node scripts/import-osm.mjs --area "Pelotas" --state "Rio Grande do Sul"
//   node scripts/import-osm.mjs --input saved-overpass.json   # reuse a saved Overpass answer
//
// Output (in ./out, not committed):
//   osm-<slug>.geojson  every candidate, for a human to look at on a map
//   osm-<slug>.sql      idempotent inserts (on conflict do nothing), to apply with psql
//                       by an administrator AFTER review. Nothing is written to any database here.
//
// Only real OSM data is used, under ODbL 1.0, with attribution "© OpenStreetMap contributors".
// Imported points start as "unconfirmed" (last_seen_at = null) until someone visits them.
// What is imported:
//   - natural=tree with species/taxon matching a species already in our catalogue
//   - amenity=drinking_water (not marked as non-potable)
//   - amenity=toilets with fee=no and public access
//   - leisure=garden + garden:type=community
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, v, i, all) => (v.startsWith('--') ? [...acc, [v.slice(2), all[i + 1]]] : acc), []),
)
const AREA = args.area ?? 'Santa Maria'
const STATE = args.state ?? 'Rio Grande do Sul'
const OVERPASS = args.overpass ?? 'https://overpass-api.de/api/interpreter'
const slug = AREA.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')

// Species we already have in the catalogue -> category. Unknown species are skipped, never guessed.
const TREE_SPECIES = {
  'Eugenia uniflora': 'arvores-frutiferas',
  'Eugenia involucrata': 'arvores-frutiferas',
  'Eugenia pyriformis': 'arvores-frutiferas',
  'Plinia cauliflora': 'arvores-frutiferas',
  'Psidium guajava': 'arvores-frutiferas',
  'Psidium cattleyanum': 'arvores-frutiferas',
  'Campomanesia xanthocarpa': 'arvores-frutiferas',
  'Acca sellowiana': 'arvores-frutiferas',
  'Butia odorata': 'arvores-frutiferas',
  'Syagrus romanzoffiana': 'arvores-frutiferas',
  'Eriobotrya japonica': 'arvores-frutiferas',
  'Morus nigra': 'arvores-frutiferas',
  'Allophylus edulis': 'arvores-frutiferas',
  'Hovenia dulcis': 'arvores-frutiferas',
  'Mangifera indica': 'arvores-frutiferas',
  'Persea americana': 'arvores-frutiferas',
  'Araucaria angustifolia': 'castanhas-sementes',
}

const query = `
[out:json][timeout:120];
area["name"="${STATE}"]["admin_level"="4"]->.st;
area["name"="${AREA}"]["admin_level"="8"](area.st)->.a;
(
  node["natural"="tree"]["species"](area.a);
  node["natural"="tree"]["taxon"](area.a);
  node["amenity"="drinking_water"](area.a);
  nwr["amenity"="toilets"]["fee"="no"](area.a);
  nwr["leisure"="garden"]["garden:type"="community"](area.a);
);
out center tags;`

async function load() {
  if (args.input) return JSON.parse(await readFile(args.input, 'utf8'))
  const res = await fetch(OVERPASS, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'ComidaLivre-import/0.1 (+https://comidalivre.armazemdeideias.org)' },
    body: new URLSearchParams({ data: query }),
  })
  if (!res.ok) {
    console.error('Overpass error', res.status, await res.text())
    process.exit(1)
  }
  return res.json()
}
const { elements } = await load()

const rows = []
const skipped = {}
const skip = (why) => (skipped[why] = (skipped[why] ?? 0) + 1)

for (const el of elements) {
  const t = el.tags ?? {}
  const lat = el.lat ?? el.center?.lat
  const lng = el.lon ?? el.center?.lon
  if (lat == null || lng == null) { skip('no_coordinates'); continue }
  const ref = `${el.type}/${el.id}`
  if (t.access === 'private' || t.access === 'no' || t.access === 'customers') { skip('not_public'); continue }

  if (t.natural === 'tree') {
    const sci = (t.species ?? t.taxon ?? '').trim()
    const category = TREE_SPECIES[sci]
    if (!category) { skip('species_not_in_catalogue'); continue }
    rows.push({ ref, lat, lng, category, species: sci, name: t.name ?? null, access: 'free', opening_hours: null })
  } else if (t.amenity === 'drinking_water') {
    if (t.drinking_water === 'no') { skip('not_potable'); continue }
    rows.push({ ref, lat, lng, category: 'agua-potavel', species: null, name: t.name ?? null, access: t.opening_hours ? 'hours' : 'free', opening_hours: t.opening_hours ?? null })
  } else if (t.amenity === 'toilets') {
    rows.push({ ref, lat, lng, category: 'banheiros-publicos', species: null, name: t.name ?? null, access: t.opening_hours ? 'hours' : 'free', opening_hours: t.opening_hours ?? null })
  } else if (t.leisure === 'garden') {
    rows.push({ ref, lat, lng, category: 'hortas-comunitarias', species: null, name: t.name ?? null, access: t.opening_hours ? 'hours' : 'permission', opening_hours: t.opening_hours ?? null })
  }
}

const sq = (v) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`)
const DEFAULT_NAME = {
  'agua-potavel': 'Bebedouro',
  'banheiros-publicos': 'Banheiro público',
  'hortas-comunitarias': 'Horta comunitária',
}

const sql = [
  `-- OSM import for ${AREA} (${STATE}), generated ${new Date().toISOString()}`,
  '-- Data © OpenStreetMap contributors, ODbL 1.0. Review the GeoJSON before applying.',
  'begin;',
  `insert into public.data_sources (name, url, license, attribution)
   select 'OpenStreetMap', 'https://www.openstreetmap.org', 'ODbL-1.0', '© OpenStreetMap contributors'
   where not exists (select 1 from public.data_sources where name = 'OpenStreetMap');`,
  'create temp table _osm (ref text, lat float8, lng float8, category text, species text, name text, access public.access_type, opening_hours text) on commit drop;',
]
for (const r of rows) {
  sql.push(`insert into _osm values (${sq(r.ref)}, ${r.lat}, ${r.lng}, ${sq(r.category)}, ${sq(r.species)}, ${sq(r.name)}, ${sq(r.access)}, ${sq(r.opening_hours)});`)
}
sql.push(`
with src as (select id from public.data_sources where name = 'OpenStreetMap' order by id limit 1),
ins as (
  insert into public.places (category_slug, name, geom_public, location_precision, access, opening_hours,
                             country_code, status, source_id, source_ref, license)
  select o.category,
         left(coalesce(o.name,
                       initcap((select s.names->'pt-BR'->>0 from public.species s where s.scientific_name = o.species)),
                       case o.category ${Object.entries(DEFAULT_NAME).map(([k, v]) => `when ${sq(k)} then ${sq(v)}`).join(' ')} end,
                       'Árvore frutífera'), 120),
         extensions.st_setsrid(extensions.st_makepoint(o.lng, o.lat), 4326)::extensions.geography,
         'exact', o.access, o.opening_hours, 'BR', 'published', (select id from src), o.ref, 'ODbL-1.0'
  from _osm o
  on conflict (source_id, source_ref) where source_ref is not null do nothing
  returning id, source_ref, geom_public
),
priv as (
  insert into public.place_private (place_id, geom_exact, steward_aware)
  select id, geom_public, false from ins
  returning place_id
)
insert into public.place_species (place_id, species_id)
select i.id, s.id from ins i
join _osm o on o.ref = i.source_ref
join public.species s on s.scientific_name = o.species;`)
sql.push('commit;')

const geojson = {
  type: 'FeatureCollection',
  attribution: '© OpenStreetMap contributors, ODbL 1.0',
  features: rows.map((r) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.lng, r.lat] }, properties: r })),
}

await mkdir('out', { recursive: true })
await writeFile(`out/osm-${slug}.geojson`, JSON.stringify(geojson, null, 1))
await writeFile(`out/osm-${slug}.sql`, sql.join('\n') + '\n')
const byCat = rows.reduce((m, r) => ((m[r.category] = (m[r.category] ?? 0) + 1), m), {})
console.log(`OSM elements: ${elements.length}. Candidates: ${rows.length}`, byCat)
console.log('Skipped:', skipped)
console.log(`Review out/osm-${slug}.geojson, then apply out/osm-${slug}.sql with psql as an administrator.`)
