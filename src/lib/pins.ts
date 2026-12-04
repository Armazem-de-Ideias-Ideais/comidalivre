import { ICONS } from './icons'
import type { Freshness } from './freshness'

const PIN_PATH = 'M20 2C10 2 2 10 2 20c0 12 18 28 18 28s18-16 18-28C38 10 30 2 20 2z'

export interface PinOptions {
  color: string
  icon: string
  family: string
  fresh: Freshness
  approx: boolean
  restricted: boolean
  offSeason: boolean
}

/** Same silhouette for every point; colour = family, icon = category, treatment = state. Never colour alone. */
export function pinSvg(o: PinOptions): string {
  const ink = o.family === 'C' ? '#1F2A22' : '#FFFFFF'
  const icon = ICONS[o.icon] ?? ''
  if (o.approx) {
    return `<svg width="50" height="50" viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="22" fill="${o.color}" fill-opacity="0.18" stroke="${o.color}" stroke-width="1.5" stroke-dasharray="3 3"/><circle cx="25" cy="25" r="11" fill="${o.color}"/><g transform="translate(17.5 17.5) scale(0.625)" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${icon}</g></svg>`
  }
  const faded = o.fresh === 'stale'
  const body = faded
    ? `<path d="${PIN_PATH}" fill="${o.color}" fill-opacity="0.35" stroke="#B04A26" stroke-width="2" stroke-dasharray="4 3"/>`
    : `<path d="${PIN_PATH}" fill="${o.color}" stroke="#FFFFFF" stroke-width="2"/>`
  const glyph = `<g transform="translate(9 8) scale(0.92)" fill="none" stroke="${faded ? '#B04A26' : ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${icon}</g>`
  let badge = ''
  if (o.restricted) {
    badge = '<circle cx="38" cy="10" r="9" fill="#FFFFFF" stroke="#1F2A22" stroke-width="1.5"/><rect x="34" y="9" width="8" height="6" rx="1" fill="#1F2A22"/><path d="M35.5 9V7.5a2.5 2.5 0 0 1 5 0V9" stroke="#1F2A22" stroke-width="1.5" fill="none"/>'
  } else if (o.offSeason) {
    badge = '<circle cx="38" cy="10" r="9" fill="#FFFFFF" stroke="#1F2A22" stroke-width="1.5"/><path d="M38 6v4l3 2" stroke="#1F2A22" stroke-width="1.8" fill="none" stroke-linecap="round"/>'
  }
  const w = badge ? 48 : 40
  return `<svg width="${w}" height="50" viewBox="0 0 ${w} 50" aria-hidden="true">${body}${glyph}${badge}</svg>`
}
