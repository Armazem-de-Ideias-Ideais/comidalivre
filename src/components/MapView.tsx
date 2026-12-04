import { useEffect, useRef, useState } from 'react'
import { Map as MapLibre, Marker as MLMarker, NavigationControl, type GeoJSONSource, type Map as MLMap, type Marker } from '../lib/maplibre'
import type { Category, MapPlace } from '../lib/types'
import { freshness, inSeason } from '../lib/freshness'
import { pinSvg } from '../lib/pins'

export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron'

export interface ViewState { lat: number; lng: number; zoom: number }

interface Props {
  initial: ViewState
  places: MapPlace[]
  categories: Record<string, Category>
  onMove: (v: ViewState, bounds: { west: number; south: number; east: number; north: number }) => void
  onSelect: (id: string) => void
  onError?: () => void
  label: string
  mapRef?: React.MutableRefObject<MLMap | null>
}

export function MapView({ initial, places, categories, onMove, onSelect, onError, label, mapRef }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<MLMap | null>(null)
  const markers = useRef(new Map<string, Marker>())
  const [ready, setReady] = useState(false)
  const handlers = useRef({ onMove, onSelect, onError })
  handlers.current = { onMove, onSelect, onError }
  const catsRef = useRef(categories)
  catsRef.current = categories

  useEffect(() => {
    if (!el.current) return
    let m: MLMap
    try {
      m = new MapLibre({
        container: el.current,
        style: MAP_STYLE,
        center: [initial.lng, initial.lat],
        zoom: initial.zoom,
        attributionControl: { compact: true },
        cooperativeGestures: false,
      })
    } catch {
      handlers.current.onError?.()
      return
    }
    map.current = m
    if (mapRef) mapRef.current = m
    m.addControl(new NavigationControl({ showCompass: false }), 'bottom-left')
    const emit = () => {
      const c = m.getCenter()
      const b = m.getBounds()
      handlers.current.onMove({ lat: c.lat, lng: c.lng, zoom: m.getZoom() }, {
        west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth(),
      })
    }
    m.on('load', () => {
      m.addSource('places', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 48, clusterMaxZoom: 15 })
      // invisible layers so features can be queried; the visuals are HTML markers (accessible, crisp SVG pins)
      m.addLayer({ id: 'places-q', type: 'circle', source: 'places', paint: { 'circle-radius': 0, 'circle-opacity': 0 } })
      setReady(true)
      emit()
    })
    m.on('moveend', emit)
    // If the base map cannot load (tile service down, offline), fall back to the list.
    const failTimer = window.setTimeout(() => {
      if (!m.isStyleLoaded()) handlers.current.onError?.()
    }, 12000)
    m.once('load', () => window.clearTimeout(failTimer))
    m.on('render', () => syncMarkers())
    return () => {
      window.clearTimeout(failTimer)
      markers.current.forEach((mk) => mk.remove())
      markers.current.clear()
      m.remove()
      map.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function syncMarkers() {
    const m = map.current
    if (!m || !m.getSource('places') || !m.isSourceLoaded('places')) return
    const feats = m.querySourceFeatures('places')
    const seen = new Set<string>()
    const month = new Date().getMonth() + 1
    for (const f of feats) {
      const props = f.properties as Record<string, unknown>
      const coords = (f.geometry as { coordinates: number[] }).coordinates as [number, number]
      const key = props.cluster ? `c${props.cluster_id}` : String(props.id)
      if (seen.has(key)) continue
      seen.add(key)
      if (markers.current.has(key)) continue
      const node = document.createElement('button')
      if (props.cluster) {
        const count = Number(props.point_count)
        node.className = 'cluster'
        node.type = 'button'
        node.setAttribute('aria-label', `${count}`)
        node.innerHTML = `<span>${count > 999 ? Math.round(count / 1000) + 'k' : count}</span>`
        node.onclick = () => {
          const src = m.getSource('places') as GeoJSONSource
          src.getClusterExpansionZoom(Number(props.cluster_id)).then((z) => m.easeTo({ center: coords, zoom: z + 0.5 }))
        }
      } else {
        const cat = catsRef.current[String(props.category_slug)]
        node.className = 'pin'
        node.type = 'button'
        node.setAttribute('aria-label', `${props.name}`)
        const months = props.months ? (JSON.parse(String(props.months)) as number[] | null) : null
        node.innerHTML = pinSvg({
          color: cat?.color ?? '#5A6B5E',
          icon: cat?.icon ?? 'tree',
          family: String(props.family),
          fresh: freshness((props.last_seen_at as string | null) ?? null),
          approx: props.location_precision === 'approx',
          restricted: props.access !== 'free',
          offSeason: inSeason(months, month) === false,
        })
        node.onclick = (ev) => {
          ev.stopPropagation()
          handlers.current.onSelect(String(props.id))
        }
      }
      const approx = !props.cluster && props.location_precision === 'approx'
      const mk = new MLMarker({ element: node, anchor: props.cluster || approx ? 'center' : 'bottom' }).setLngLat(coords).addTo(m)
      markers.current.set(key, mk)
    }
    for (const [key, mk] of markers.current) {
      if (!seen.has(key)) {
        mk.remove()
        markers.current.delete(key)
      }
    }
  }

  useEffect(() => {
    const m = map.current
    if (!m || !ready) return
    const src = m.getSource('places') as GeoJSONSource | undefined
    if (!src) return
    // markers depend on category data too; rebuild them
    markers.current.forEach((mk) => mk.remove())
    markers.current.clear()
    src.setData({
      type: 'FeatureCollection',
      features: places.map((p) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
        properties: { ...p, months: JSON.stringify(p.months) },
      })),
    })
  }, [places, ready, categories])

  return <div ref={el} className="map" role="application" aria-label={label} />
}
