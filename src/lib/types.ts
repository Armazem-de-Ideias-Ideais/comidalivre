export type Family = 'A' | 'B' | 'C' | 'D' | 'E' | 'F'
export type Access = 'free' | 'hours' | 'permission'
export type Precision = 'exact' | 'approx'
export type ObservationKind = 'exists' | 'has_food' | 'no_food_now' | 'not_found' | 'flowering' | 'ripe'
export type ReportReason = 'unsafe' | 'private_property' | 'sensitive_location' | 'wrong' | 'duplicate' | 'abuse' | 'privacy'
export type Role = 'visitor' | 'contributor' | 'moderator' | 'admin'

export interface CategoryText { name: string; description?: string; safety?: string }
export interface Category {
  slug: string
  family: Family
  color: string
  icon: string
  resource_kind: string
  i18n: Record<string, CategoryText>
  moderation: 'post' | 'pre'
  default_precision: Precision
  active: boolean
  sort: number
}

export interface Species {
  id: number
  scientific_name: string
  names: Record<string, string[]>
  edible_parts: string[]
  safety_warning: Record<string, string> | null
}

export interface MapPlace {
  id: string
  name: string
  category_slug: string
  family: Family
  lat: number
  lng: number
  location_precision: Precision
  access: Access
  last_seen_at: string | null
  months: number[] | null
  confirmed: boolean
}

export interface PlaceDetail {
  id: string
  name: string
  description: string | null
  description_lang: string
  category: { slug: string; family: Family; color: string; icon: string; i18n: Record<string, CategoryText> }
  lat: number
  lng: number
  location_precision: Precision
  access: Access
  access_notes: string | null
  opening_hours: string | null
  months: number[] | null
  status: 'pending' | 'published' | 'suspended' | 'removed'
  last_seen_at: string | null
  created_at: string
  updated_at: string
  license: string
  is_mine: boolean
  source: { name: string; url: string | null; license: string; attribution: string } | null
  species: (Species & { quantity: number | null })[]
  confirmations: number
  observations: { kind: ObservationKind; observed_on: string; note: string | null; author: string | null }[]
  photos: { id: string; path: string; thumb: string | null; license: string; author: string | null }[]
}
