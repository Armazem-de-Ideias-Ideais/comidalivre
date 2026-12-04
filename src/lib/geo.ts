// Calls to our own Worker (same origin). The Worker decides the country from the edge
// (request.cf.country) without storing the IP, and proxies the geocoder with caching.
export interface GeocodeResult { label: string; lat: number; lng: number }

export async function initialCountryView(): Promise<{ lat: number; lng: number; zoom: number } | null> {
  const res = await fetch('/api/geo', { headers: { accept: 'application/json' } })
  if (!res.ok) return null
  const data = (await res.json()) as { country: string | null; view: { lat: number; lng: number; zoom: number } | null }
  return data.view
}

export async function geocode(q: string, lang: string): Promise<GeocodeResult[]> {
  const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}&lang=${encodeURIComponent(lang)}`)
  if (!res.ok) return []
  return (await res.json()) as GeocodeResult[]
}

export async function reverseCountry(lat: number, lng: number): Promise<string | null> {
  try {
    const res = await fetch(`/api/reverse?lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}`)
    if (!res.ok) return null
    const data = (await res.json()) as { country: string | null }
    return data.country
  } catch {
    return null
  }
}
