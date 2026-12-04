// The map state lives in the URL so any view can be shared: ?at=lat,lng,zoom&f=A,B&q=free,season&p=<place id>
export interface MapUrlState {
  lat?: number
  lng?: number
  zoom?: number
  families: string[]
  quick: string[]
  place?: string
}

export function parseMapState(search: string): MapUrlState {
  const params = new URLSearchParams(search)
  const state: MapUrlState = { families: [], quick: [] }
  const at = params.get('at')
  if (at) {
    const [lat, lng, zoom] = at.split(',').map(Number)
    if (isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      state.lat = lat
      state.lng = lng
      if (isFinite(zoom) && zoom >= 0 && zoom <= 22) state.zoom = zoom
    }
  }
  state.families = (params.get('f') ?? '').split(',').filter((f) => /^[A-F]$/.test(f))
  state.quick = (params.get('q') ?? '').split(',').filter((q) => /^[a-z-]+$/.test(q))
  const p = params.get('p')
  if (p && /^[0-9a-f-]{36}$/i.test(p)) state.place = p
  return state
}

export function serializeMapState(s: MapUrlState): string {
  const params = new URLSearchParams()
  if (s.lat !== undefined && s.lng !== undefined) {
    params.set('at', [s.lat.toFixed(5), s.lng.toFixed(5), (s.zoom ?? 13).toFixed(2)].join(','))
  }
  if (s.families.length) params.set('f', s.families.join(','))
  if (s.quick.length) params.set('q', s.quick.join(','))
  if (s.place) params.set('p', s.place)
  const out = params.toString().replace(/%2C/g, ',')
  return out ? `?${out}` : ''
}
