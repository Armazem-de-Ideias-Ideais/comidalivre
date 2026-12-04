import { useEffect, useRef } from 'react'
import { Map as MapLibre, type Map as MLMap } from '../lib/maplibre'
import { MAP_STYLE } from './MapView'

/** A map with a fixed pin in the centre: the person drags the map under the pin. */
export function PickMap({ lat, lng, zoom, color = '#D8653D', onChange, label, mapRef }: {
  lat: number; lng: number; zoom: number; color?: string; label: string
  onChange: (lat: number, lng: number, zoom: number) => void
  mapRef?: React.MutableRefObject<MLMap | null>
}) {
  const el = useRef<HTMLDivElement>(null)
  const cb = useRef(onChange)
  cb.current = onChange

  useEffect(() => {
    if (!el.current) return
    const m = new MapLibre({ container: el.current, style: MAP_STYLE, center: [lng, lat], zoom, attributionControl: { compact: true } })
    if (mapRef) mapRef.current = m
    m.on('moveend', () => {
      const c = m.getCenter()
      cb.current(c.lat, c.lng, m.getZoom())
    })
    return () => {
      m.remove()
      if (mapRef) mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <div ref={el} className="map" role="application" aria-label={label} />
      <svg className="center-pin" width="40" height="50" viewBox="0 0 40 50" aria-hidden="true">
        <path d="M20 2C10 2 2 10 2 20c0 12 18 28 18 28s18-16 18-28C38 10 30 2 20 2z" fill={color} stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="20" cy="19" r="5" fill="#FFFFFF" />
      </svg>
    </>
  )
}
