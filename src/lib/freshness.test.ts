import { describe, expect, it } from 'vitest'
import { distanceMeters, freshness, inSeason, visibleOnMap } from './freshness'
import { parseMapState, serializeMapState } from './urlState'

const now = Date.parse('2026-12-04T12:00:00Z')
const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString()

describe('freshness', () => {
  it('classifies by last sighting', () => {
    expect(freshness(null, now)).toBe('unconfirmed')
    expect(freshness(daysAgo(10), now)).toBe('recent')
    expect(freshness(daysAgo(200), now)).toBe('aging')
    expect(freshness(daysAgo(400), now)).toBe('stale')
    expect(freshness(daysAgo(800), now)).toBe('expired')
  })
  it('hides only places unseen for 24+ months', () => {
    expect(visibleOnMap({ last_seen_at: null }, now)).toBe(true)
    expect(visibleOnMap({ last_seen_at: daysAgo(800) }, now)).toBe(false)
  })
  it('season is unknown when months are unknown', () => {
    expect(inSeason(null, 3)).toBeNull()
    expect(inSeason([10, 11, 12], 11)).toBe(true)
    expect(inSeason([10, 11, 12], 3)).toBe(false)
  })
  it('measures distance', () => {
    expect(Math.round(distanceMeters(-29.68, -53.8, -29.68, -53.8))).toBe(0)
    expect(distanceMeters(-29.68, -53.8, -29.69, -53.8)).toBeGreaterThan(1100)
  })
})

describe('url state', () => {
  it('round-trips the map state', () => {
    const s = { lat: -29.68421, lng: -53.80691, zoom: 15, families: ['A', 'F'], quick: ['free'], place: '0b8e8a1e-3a51-4ac4-9a63-1f8d2b7c0e11' }
    const parsed = parseMapState(serializeMapState(s))
    expect(parsed.families).toEqual(['A', 'F'])
    expect(parsed.quick).toEqual(['free'])
    expect(parsed.place).toBe(s.place)
    expect(parsed.lat).toBeCloseTo(s.lat, 4)
  })
  it('ignores junk', () => {
    const parsed = parseMapState('?at=999,1,2&f=Z,A&p=<script>')
    expect(parsed.lat).toBeUndefined()
    expect(parsed.families).toEqual(['A'])
    expect(parsed.place).toBeUndefined()
  })
})
