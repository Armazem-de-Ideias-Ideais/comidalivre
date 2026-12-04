import type { MapPlace } from './types'

export type Freshness = 'recent' | 'aging' | 'stale' | 'unconfirmed' | 'expired'

const DAY = 86_400_000

/** recent: seen in 6 months. aging: 6-12. stale: 12-24 (shown faded). expired: 24+ (left out of the map). */
export function freshness(lastSeen: string | null, now = Date.now()): Freshness {
  if (!lastSeen) return 'unconfirmed'
  const days = (now - new Date(lastSeen).getTime()) / DAY
  if (days <= 183) return 'recent'
  if (days <= 365) return 'aging'
  if (days <= 730) return 'stale'
  return 'expired'
}

export function inSeason(months: number[] | null | undefined, month: number): boolean | null {
  if (!months || months.length === 0) return null
  return months.includes(month)
}

export function visibleOnMap(p: Pick<MapPlace, 'last_seen_at'>, now = Date.now()): boolean {
  return freshness(p.last_seen_at, now) !== 'expired'
}

export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6_371_000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
