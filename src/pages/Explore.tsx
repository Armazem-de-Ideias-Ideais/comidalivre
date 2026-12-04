import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Map as MLMap } from 'maplibre-gl'
import { MapView, type ViewState } from '../components/MapView'
import { Icon, CategoryDot } from '../components/Icon'
import { Menu } from '../components/Menu'
import { useApp, loadLastView, saveLastView } from '../lib/app'
import { placesInBBox, searchPlaces, type BBox } from '../lib/api'
import { backendConfigured } from '../lib/supabase'
import { parseMapState, serializeMapState } from '../lib/urlState'
import { distanceMeters, freshness, inSeason, visibleOnMap } from '../lib/freshness'
import { categoryName, formatDistance, relativeTime } from '../i18n'
import type { MapPlace } from '../lib/types'
import { geocode, initialCountryView, type GeocodeResult } from '../lib/geo'

const WORLD: ViewState = { lat: 10, lng: -30, zoom: 1.6 }

const QUICK = [
  { id: 'near', label: 'explore.nearMe' },
  { id: 'free', label: 'explore.freeHarvest' },
  { id: 'season', label: 'explore.fruitingNow' },
  { id: 'gardens', label: 'explore.gardens', families: ['B'] },
  { id: 'solidarity', label: 'explore.solidarity', families: ['C', 'D'] },
  { id: 'seeds', label: 'explore.seeds', families: ['E'] },
  { id: 'water', label: 'explore.waterToilets', families: ['F'] },
] as const

function boundsFromView(v: ViewState): BBox {
  const w = typeof window !== 'undefined' ? window.innerWidth : 400
  const h = typeof window !== 'undefined' ? window.innerHeight : 800
  const degPerPx = 360 / (256 * 2 ** v.zoom)
  const dx = (w / 2) * degPerPx
  const dy = (h / 2) * degPerPx * Math.cos((v.lat * Math.PI) / 180)
  return { west: v.lng - dx, east: v.lng + dx, south: Math.max(-85, v.lat - dy), north: Math.min(85, v.lat + dy) }
}

export default function Explore({ listMode = false }: { listMode?: boolean }) {
  const { t, i18n } = useTranslation()
  const { categoryBySlug, toast } = useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const url = useMemo(() => parseMapState(location.search), [location.search])
  const [view, setView] = useState<ViewState | null>(() => {
    if (url.lat !== undefined && url.lng !== undefined) return { lat: url.lat, lng: url.lng, zoom: url.zoom ?? 14 }
    return loadLastView()
  })
  const [bbox, setBbox] = useState<BBox | null>(view ? boundsFromView(view) : null)
  const [places, setPlaces] = useState<MapPlace[]>([])
  const [loading, setLoading] = useState(false)
  const [mapFailed, setMapFailed] = useState(false)
  const [quick, setQuick] = useState<string[]>(url.quick)
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<{ places: Awaited<ReturnType<typeof searchPlaces>>; addresses: GeocodeResult[] } | null>(null)
  const mapRef = useRef<MLMap | null>(null)
  const selected = url.place

  // First visit without a saved view: start in the visitor's country (decided at the edge, IP not stored).
  useEffect(() => {
    if (view) return
    let alive = true
    initialCountryView()
      .then((v) => alive && setView(v ?? WORLD))
      .catch(() => alive && setView(WORLD))
    return () => {
      alive = false
    }
  }, [view])

  const families = useMemo(() => {
    const f = new Set<string>()
    for (const q of QUICK) if (quick.includes(q.id) && 'families' in q) q.families.forEach((x) => f.add(x))
    return [...f]
  }, [quick])

  // Keep the URL in sync so any view can be shared.
  const syncUrl = useCallback(
    (v: ViewState | null, q: string[], p?: string) => {
      const s = serializeMapState({ lat: v?.lat, lng: v?.lng, zoom: v?.zoom, families: [], quick: q, place: p })
      navigate({ pathname: location.pathname, search: s }, { replace: true })
    },
    [navigate, location.pathname],
  )

  const onMove = useCallback(
    (v: ViewState, b: BBox) => {
      setView(v)
      setBbox(b)
      saveLastView(v)
      syncUrl(v, quick, selected)
    },
    [quick, selected, syncUrl],
  )

  // Load places for the visible area.
  useEffect(() => {
    if (!backendConfigured || !bbox) return
    const handle = window.setTimeout(() => {
      setLoading(true)
      placesInBBox(bbox, {
        families: families.length ? families : null,
        freeAccess: quick.includes('free'),
        month: quick.includes('season') ? new Date().getMonth() + 1 : null,
      })
        .then((rows) => setPlaces(rows.filter((p) => visibleOnMap(p) && !(p.category_slug === 'fungos'))))
        .catch(() => toast(t('common.error')))
        .finally(() => setLoading(false))
    }, 250)
    return () => window.clearTimeout(handle)
  }, [bbox, families, quick, toast, t])

  function toggleQuick(id: string) {
    if (id === 'near') {
      locate()
      return
    }
    const next = quick.includes(id) ? quick.filter((q) => q !== id) : [...quick, id]
    setQuick(next)
    syncUrl(view, next, selected)
  }

  function locate() {
    if (!('geolocation' in navigator)) {
      toast(t('explore.locationDenied'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const v = { lat: pos.coords.latitude, lng: pos.coords.longitude, zoom: 16 }
        setMe({ lat: v.lat, lng: v.lng })
        flyTo(v)
      },
      () => toast(t('explore.locationDenied')),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  }

  function flyTo(v: ViewState) {
    if (mapRef.current) mapRef.current.flyTo({ center: [v.lng, v.lat], zoom: v.zoom })
    else {
      setView(v)
      setBbox(boundsFromView(v))
      syncUrl(v, quick, selected)
    }
  }

  // Search: places in the database + addresses from the geocoder.
  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults(null)
      return
    }
    const handle = window.setTimeout(async () => {
      const coord = q.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/)
      if (coord) {
        setResults({ places: [], addresses: [{ label: q, lat: Number(coord[1]), lng: Number(coord[2]) }] })
        return
      }
      const [pl, ad] = await Promise.all([
        backendConfigured ? searchPlaces(q).catch(() => []) : Promise.resolve([]),
        geocode(q, i18n.language).catch(() => []),
      ])
      setResults({ places: pl, addresses: ad })
    }, 350)
    return () => window.clearTimeout(handle)
  }, [query, i18n.language])

  const center = view ?? WORLD
  const ref = me ?? center
  const sorted = useMemo(
    () => [...places].sort((a, b) => distanceMeters(ref.lat, ref.lng, a.lat, a.lng) - distanceMeters(ref.lat, ref.lng, b.lat, b.lng)),
    [places, ref.lat, ref.lng],
  )
  const selectedPlace = selected ? places.find((p) => p.id === selected) : undefined
  const showList = listMode || mapFailed

  function select(id: string) {
    syncUrl(view, quick, id)
  }

  const rows = selectedPlace ? [selectedPlace] : showList ? sorted : sorted.slice(0, 3)

  return (
    <div className="explore">
      <div className="explore-side">
        <div className="explore-top">
          <form className="searchbar" role="search" onSubmit={(e) => e.preventDefault()}>
            <button type="button" className="ib" style={{ boxShadow: 'none' }} aria-label={t('nav.menu')} onClick={() => setMenuOpen(true)}>
              <Icon name="menu" />
            </button>
            <label htmlFor="q" className="sr-only">{t('explore.search')}</label>
            <input id="q" type="search" autoComplete="off" placeholder={t('explore.searchPlaceholder')} value={query} onChange={(e) => setQuery(e.target.value)} />
            <span style={{ paddingInlineEnd: 10, display: 'flex' }}><Icon name="search" color="var(--muted)" /></span>
            {results && (
              <div className="search-results" aria-label={t('explore.results')}>
                {results.places.length === 0 && results.addresses.length === 0 && <p className="muted small" style={{ padding: 10 }}>{t('explore.noResults')}</p>}
                {results.places.length > 0 && <span className="cap" style={{ padding: '6px 10px' }}>{t('explore.places')}</span>}
                {results.places.map((r) => (
                  <button key={r.id} type="button" onClick={() => { setQuery(''); setResults(null); navigate(`/p/${r.id}`) }}>
                    <b>{r.name}</b>
                    <span className="muted small">{categoryName(categoryBySlug[r.category_slug]?.i18n)}</span>
                  </button>
                ))}
                {results.addresses.length > 0 && <span className="cap" style={{ padding: '6px 10px' }}>{t('explore.addresses')}</span>}
                {results.addresses.map((r, i) => (
                  <button key={i} type="button" onClick={() => { setQuery(''); setResults(null); flyTo({ lat: r.lat, lng: r.lng, zoom: 16 }) }}>
                    <span>{r.label}</span>
                  </button>
                ))}
              </div>
            )}
          </form>
          <div className="chips" role="group" aria-label={t('explore.families')}>
            {QUICK.map((q) => (
              <button key={q.id} type="button" className="chip" aria-pressed={q.id === 'near' ? me !== null : quick.includes(q.id)} onClick={() => toggleQuick(q.id)}>
                {t(q.label)}
              </button>
            ))}
          </div>
          {!backendConfigured && <div className="notice notice-warn" role="status">{t('common.backendMissing')}</div>}
          {mapFailed && <div className="notice notice-warn" role="status">{t('explore.mapUnavailable')}</div>}
        </div>

        <section className="sheet" aria-live="polite">
          <div className="sheet-handle" />
          <div className="sheet-head">
            <h2>
              {loading && places.length === 0 ? t('common.loading') : places.length >= 2000 ? t('explore.tooMany') : t('explore.countInArea', { count: places.length })}
            </h2>
            {!mapFailed && (
              listMode ? (
                <Link to={{ pathname: '/', search: location.search }} style={{ fontSize: 14, fontWeight: 600 }}>{t('explore.seeMap')}</Link>
              ) : (
                <Link to={{ pathname: '/lista', search: location.search }} style={{ fontSize: 14, fontWeight: 600 }}>{t('explore.seeList')}</Link>
              )
            )}
          </div>
          {places.length === 0 && !loading && backendConfigured && bbox && <p className="muted">{t('explore.empty')}</p>}
          {rows.map((p) => (
            <PlaceRow key={p.id} p={p} refPoint={me} />
          ))}
          {selectedPlace && (
            <button type="button" className="link-btn" onClick={() => syncUrl(view, quick, undefined)}>{t('common.close')}</button>
          )}
        </section>
      </div>

      {!showList && view && (
        <>
          <MapView
            initial={view}
            places={places}
            categories={categoryBySlug}
            onMove={onMove}
            onSelect={select}
            onError={() => setMapFailed(true)}
            label={t('nav.explore')}
            mapRef={mapRef}
          />
          <div className="fabs">
            <button type="button" className="ib" aria-label={t('explore.myLocation')} onClick={locate}><Icon name="locate" /></button>
            <Link to={{ pathname: '/adicionar', search: view ? `?at=${view.lat.toFixed(5)},${view.lng.toFixed(5)},${Math.max(view.zoom, 16).toFixed(1)}` : '' }}
              className="fab-add" aria-label={t('nav.add')}>
              <Icon name="plus" size={28} color="#FFFFFF" strokeWidth={2.6} />
            </Link>
          </div>
        </>
      )}
      {showList && (
        <div className="fabs" style={{ insetBlockEnd: 24 }}>
          <Link to="/adicionar" className="fab-add" aria-label={t('nav.add')}><Icon name="plus" size={28} color="#FFFFFF" strokeWidth={2.6} /></Link>
        </div>
      )}
      <Menu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </div>
  )
}

function PlaceRow({ p, refPoint }: { p: MapPlace; refPoint: { lat: number; lng: number } | null }) {
  const { t } = useTranslation()
  const { categoryBySlug } = useApp()
  const cat = categoryBySlug[p.category_slug]
  const fresh = freshness(p.last_seen_at)
  const season = inSeason(p.months, new Date().getMonth() + 1)
  const bits = [
    refPoint ? formatDistance(distanceMeters(refPoint.lat, refPoint.lng, p.lat, p.lng)) : null,
    t(`access.${p.access}`),
    fresh === 'unconfirmed' || !p.last_seen_at ? t('fresh.unconfirmed') : fresh === 'stale' ? t('fresh.stale') : t('fresh.recent', { when: relativeTime(p.last_seen_at) }),
  ].filter(Boolean)
  return (
    <Link to={`/p/${p.id}`} className={`place-row${fresh === 'stale' ? ' stale' : ''}`}>
      <CategoryDot color={cat?.color ?? '#5A6B5E'} icon={cat?.icon ?? 'tree'} family={p.family} />
      <span className="txt">
        <b>{p.name}</b>
        <span>{bits.join(' · ')}</span>
      </span>
      {season === true && <span className="badge badge-green">{t('fresh.inSeason')}</span>}
      {p.location_precision === 'approx' && <span className="badge badge-sand">≈ 300 m</span>}
    </Link>
  )
}
