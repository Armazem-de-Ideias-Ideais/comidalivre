/**
 * Comida Livre edge Worker (Cloudflare).
 *
 * Serves the built SPA from static assets and adds a few small endpoints:
 *   GET /api/geo              -> {country, view}   country from request.cf (IP is never stored)
 *   GET /api/geocode?q=&lang= -> [{label,lat,lng}] Nominatim proxy, cached
 *   GET /api/reverse?lat=&lng= -> {country}        Nominatim reverse (country only), cached
 *   GET /export/places.geojson | /export/places.csv  open data dump (ODbL), cached
 *   GET /p/:id                -> SPA shell with Open Graph tags for that place
 *
 * Only the PUBLIC Supabase anon key is used here (the same one the browser uses).
 * No service role key, no secrets.
 */
import { COUNTRY_VIEWS } from './countries'

export interface Env {
  ASSETS: Fetcher
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
  SITE_URL: string
  NOMINATIM_URL?: string
  CONTACT_URL?: string
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ODBL = 'Comida Livre contributors, ODbL 1.0 (https://opendatacommons.org/licenses/odbl/1-0/)'

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    if (request.method !== 'GET' && request.method !== 'HEAD') return withHeaders(new Response('Method not allowed', { status: 405 }))
    try {
      let res: Response
      if (url.pathname === '/api/geo') res = geo(request)
      else if (url.pathname === '/api/geocode') res = await geocode(url, env, ctx)
      else if (url.pathname === '/api/reverse') res = await reverse(url, env, ctx)
      else if (url.pathname === '/export/places.geojson' || url.pathname === '/export/places.csv') res = await exportPlaces(request, url, env, ctx)
      else if (/^\/p\/[^/]+\/?$/.test(url.pathname)) res = await placePage(request, url, env)
      else res = await env.ASSETS.fetch(request)
      return withHeaders(res)
    } catch (e) {
      console.error('worker_error', url.pathname, e instanceof Error ? e.message : String(e))
      return withHeaders(json({ error: 'unavailable' }, 502))
    }
  },
} satisfies ExportedHandler<Env>

// ---------------------------------------------------------------------------
// Security headers
// ---------------------------------------------------------------------------
// Keep in sync with public/_headers (which covers the static assets).
const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://tiles.openfreemap.org https://*.supabase.co",
    "connect-src 'self' https://tiles.openfreemap.org https://*.supabase.co wss://*.supabase.co",
    "worker-src 'self' blob:",
    'child-src blob:',
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(self), camera=(self), microphone=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
}

function withHeaders(res: Response): Response {
  const out = new Response(res.body, res)
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v)
  return out
}

function json(data: unknown, status = 200, maxAge = 0): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': maxAge > 0 ? `public, max-age=${maxAge}` : 'no-store',
    },
  })
}

// ---------------------------------------------------------------------------
// /api/geo: initial map view from the visitor's country. Nothing is stored.
// ---------------------------------------------------------------------------
function geo(request: Request): Response {
  const country = ((request as Request & { cf?: { country?: string } }).cf?.country ?? '').toUpperCase() || null
  const view = country ? COUNTRY_VIEWS[country] ?? null : null
  return json({ country, view: view ? { lat: view[0], lng: view[1], zoom: view[2] } : null })
}

// ---------------------------------------------------------------------------
// Nominatim proxy. Policy: identify the app, cache results, at most ~1 req/s.
// https://operations.osmfoundation.org/policies/nominatim/
// ---------------------------------------------------------------------------
let lastNominatimCall = 0

async function nominatim(path: string, params: Record<string, string>, env: Env, ctx: ExecutionContext, ttl: number): Promise<unknown | null> {
  const base = env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org'
  const u = new URL(path, base)
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v)
  u.searchParams.set('format', 'jsonv2')
  const cacheKey = new Request(u.toString(), { method: 'GET' })
  const cache = caches.default
  const hit = await cache.match(cacheKey)
  if (hit) return hit.json()

  // Simple per-isolate spacing; the edge cache absorbs repeated queries.
  const wait = lastNominatimCall + 1000 - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, Math.min(wait, 1000)))
  lastNominatimCall = Date.now()

  const res = await fetch(u.toString(), {
    headers: {
      'User-Agent': `ComidaLivre/0.1 (+${env.CONTACT_URL || env.SITE_URL || 'https://comidalivre.armazemdeideias.org'})`,
      Referer: env.SITE_URL || 'https://comidalivre.armazemdeideias.org',
      'Accept-Language': params['accept-language'] ?? 'pt-BR',
    },
  })
  if (!res.ok) return null
  const data = await res.json()
  ctx.waitUntil(cache.put(cacheKey, new Response(JSON.stringify(data), {
    headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${ttl}` },
  })))
  return data
}

async function geocode(url: URL, env: Env, ctx: ExecutionContext): Promise<Response> {
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, 200)
  const lang = (url.searchParams.get('lang') ?? 'pt-BR').slice(0, 10)
  if (q.length < 3) return json([], 200)
  const data = (await nominatim('/search', { q, limit: '5', 'accept-language': lang, addressdetails: '0' }, env, ctx, 60 * 60 * 24 * 7)) as
    | { display_name: string; lat: string; lon: string }[]
    | null
  if (!data) return json([], 502)
  return json(data.map((d) => ({ label: d.display_name, lat: Number(d.lat), lng: Number(d.lon) })), 200, 3600)
}

async function reverse(url: URL, env: Env, ctx: ExecutionContext): Promise<Response> {
  const lat = Number(url.searchParams.get('lat'))
  const lng = Number(url.searchParams.get('lng'))
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return json({ country: null }, 400)
  // Round to ~10 km: only the country is needed, and coarse keys cache well.
  const data = (await nominatim('/reverse', { lat: lat.toFixed(1), lon: lng.toFixed(1), zoom: '3', addressdetails: '1' }, env, ctx, 60 * 60 * 24 * 30)) as
    | { address?: { country_code?: string } }
    | null
  return json({ country: data?.address?.country_code?.toUpperCase() ?? null }, 200, 86400)
}

// ---------------------------------------------------------------------------
// Supabase (public, anon key only)
// ---------------------------------------------------------------------------
async function rpc<T>(env: Env, fn: string, body: unknown, query = ''): Promise<T> {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}${query}`, {
    method: 'POST',
    headers: {
      // The apikey header alone selects the anon role. Publishable keys (sb_publishable_...)
      // are not JWTs, so they must not be sent as a Bearer token.
      apikey: env.SUPABASE_ANON_KEY,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body ?? {}),
  })
  if (!res.ok) throw new Error(`rpc ${fn} ${res.status}`)
  return (await res.json()) as T
}

interface ExportRow {
  id: string; name: string; category: string; family: string; lat: number; lng: number
  location_precision: string; access: string; opening_hours: string | null; months: number[] | null
  species: string[] | null; last_seen_at: string | null; updated_at: string
  license: string; source: string | null; source_license: string | null
}

const EXPORT_PAGE = 1000
const EXPORT_MAX_PAGES = 500

async function exportRows(env: Env): Promise<ExportRow[]> {
  const rows: ExportRow[] = []
  for (let page = 0; page < EXPORT_MAX_PAGES; page++) {
    const chunk = await rpc<ExportRow[]>(env, 'export_places', {}, `?limit=${EXPORT_PAGE}&offset=${page * EXPORT_PAGE}`)
    rows.push(...chunk)
    if (chunk.length < EXPORT_PAGE) break
  }
  return rows
}

async function exportPlaces(request: Request, url: URL, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return json({ error: 'backend_not_configured' }, 503)
  const cache = caches.default
  const cacheKey = new Request(url.origin + url.pathname, { method: 'GET' })
  const hit = await cache.match(cacheKey)
  if (hit) return hit

  const rows = await exportRows(env)
  const generated = new Date().toISOString()
  let res: Response
  if (url.pathname.endsWith('.geojson')) {
    const fc = {
      type: 'FeatureCollection',
      license: 'ODbL-1.0',
      attribution: ODBL,
      generated_at: generated,
      features: rows.map((r) => ({
        type: 'Feature',
        id: r.id,
        geometry: { type: 'Point', coordinates: [round(r.lng), round(r.lat)] },
        properties: {
          name: r.name, category: r.category, family: r.family, location_precision: r.location_precision,
          access: r.access, opening_hours: r.opening_hours, months: r.months, species: r.species,
          last_seen_at: r.last_seen_at, updated_at: r.updated_at, license: r.license,
          source: r.source, source_license: r.source_license,
          url: `${env.SITE_URL || url.origin}/p/${r.id}`,
        },
      })),
    }
    res = new Response(JSON.stringify(fc), {
      headers: {
        'content-type': 'application/geo+json; charset=utf-8',
        'content-disposition': 'attachment; filename="comidalivre-places.geojson"',
      },
    })
  } else {
    const cols = ['id', 'name', 'category', 'family', 'lat', 'lng', 'location_precision', 'access', 'opening_hours', 'months', 'species', 'last_seen_at', 'updated_at', 'license', 'source', 'source_license'] as const
    const lines = [`# ${ODBL} · generated ${generated}`, cols.join(',')]
    for (const r of rows) {
      lines.push(cols.map((c) => {
        const v = r[c]
        if (c === 'lat' || c === 'lng') return String(round(v as number))
        return csv(Array.isArray(v) ? v.join(';') : v)
      }).join(','))
    }
    res = new Response(lines.join('\r\n') + '\r\n', {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': 'attachment; filename="comidalivre-places.csv"',
      },
    })
  }
  res.headers.set('cache-control', 'public, max-age=3600')
  res.headers.set('access-control-allow-origin', '*')
  res.headers.set('link', '<https://opendatacommons.org/licenses/odbl/1-0/>; rel="license"')
  if (request.method === 'GET') ctx.waitUntil(cache.put(cacheKey, res.clone()))
  return res
}

function round(n: number): number {
  return Math.round(n * 1e6) / 1e6
}

function csv(v: unknown): string {
  if (v === null || v === undefined) return ''
  const s = String(v)
  // Neutralise spreadsheet formulas and quote when needed.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return /[",\r\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

// ---------------------------------------------------------------------------
// /p/:id: same SPA shell, with Open Graph tags for link previews.
// ---------------------------------------------------------------------------
interface PlaceMeta {
  name: string
  description: string | null
  status: string
  category: { slug: string; i18n: Record<string, { name: string }> }
}

async function placePage(request: Request, url: URL, env: Env): Promise<Response> {
  const shell = await env.ASSETS.fetch(new Request(new URL('/', url.origin), request))
  const id = url.pathname.split('/')[2]
  if (!UUID.test(id) || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return shell
  let place: PlaceMeta | null = null
  try {
    place = await rpc<PlaceMeta | null>(env, 'place_detail', { p_id: id })
  } catch {
    return shell
  }
  if (!place || place.status !== 'published') return shell
  const category = place.category.i18n?.['pt-BR']?.name ?? place.category.slug
  const title = `${place.name} · ${category} · Comida Livre`
  const description = (place.description || `${category} no mapa livre e colaborativo da comida que é de todo mundo.`).slice(0, 200)
  const canonical = `${env.SITE_URL || url.origin}/p/${id}`
  return new HTMLRewriter()
    .on('title', { element: (e) => { e.setInnerContent(title) } })
    .on('meta[name="description"]', { element: (e) => { e.setAttribute('content', description) } })
    .on('meta[property="og:title"]', { element: (e) => { e.setAttribute('content', title) } })
    .on('meta[property="og:description"]', { element: (e) => { e.setAttribute('content', description) } })
    .on('meta[property="og:image"]', { element: (e) => { e.setAttribute('content', `${env.SITE_URL || url.origin}/og.png`) } })
    .on('head', {
      element: (e) => {
        e.append(`<meta property="og:url" content="${attr(canonical)}"><link rel="canonical" href="${attr(canonical)}">`, { html: true })
      },
    })
    .transform(shell)
}

function attr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
