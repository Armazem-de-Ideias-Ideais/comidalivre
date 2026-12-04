import { supabase } from './supabase'
import type { Access, Category, MapPlace, ObservationKind, PlaceDetail, Precision, ReportReason, Role, Species } from './types'

export class ApiError extends Error {
  constructor(public code: string, message?: string) {
    super(message ?? code)
  }
}

function client() {
  if (!supabase) throw new ApiError('backend_not_configured')
  return supabase
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await client().rpc(fn, args)
  if (error) {
    // Database functions raise short codes such as 'login_required' or 'rate_limited'.
    const code = (error.message || '').split(':')[0].trim() || error.code || 'unknown_error'
    throw new ApiError(code, error.message)
  }
  return data as T
}

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await client().from('categories').select('*').order('sort')
  if (error) throw new ApiError(error.code ?? 'unknown_error', error.message)
  return data as Category[]
}

export const searchSpecies = (q: string) =>
  q.trim().length < 2 ? Promise.resolve([] as Species[]) : rpc<Species[]>('search_species', { p_query: q })

export interface BBox { west: number; south: number; east: number; north: number }
export interface MapFilters { families?: string[] | null; categories?: string[] | null; freeAccess?: boolean; month?: number | null; seenWithinDays?: number | null }

export function placesInBBox(b: BBox, f: MapFilters = {}): Promise<MapPlace[]> {
  return rpc<MapPlace[]>('places_in_bbox', {
    p_west: b.west, p_south: b.south, p_east: b.east, p_north: b.north,
    p_families: f.families?.length ? f.families : null,
    p_categories: f.categories?.length ? f.categories : null,
    p_seen_within_days: f.seenWithinDays ?? null,
    p_free_access: f.freeAccess ?? false,
    p_month: f.month ?? null,
  })
}

export const placeDetail = (id: string) => rpc<PlaceDetail | null>('place_detail', { p_id: id })
export const searchPlaces = (q: string) =>
  rpc<{ id: string; name: string; category_slug: string; lat: number; lng: number; matched: string }[]>('search_places', { p_query: q })
export const nearbyPlaces = (lat: number, lng: number, category?: string) =>
  rpc<{ id: string; name: string; category_slug: string; distance_m: number }[]>('nearby_places', {
    p_lat: lat, p_lng: lng, p_radius_m: 25, p_category: category ?? null,
  })
export const placeHistory = (id: string) =>
  rpc<{ id: number; kind: string; summary: string | null; author: string | null; created_at: string; state: string | null }[]>('place_history', { p_id: id })
export const publicStats = () => rpc<{ places: number; seen_last_90_days: number; contributors: number }>('public_stats')

export interface NewPlace {
  category: string
  name: string
  lat: number
  lng: number
  access: Access
  description?: string
  accessNotes?: string
  openingHours?: string
  months?: number[]
  speciesIds?: number[]
  precision?: Precision
  stewardContact?: string
  stewardAware?: boolean
  lang?: string
  country?: string | null
}

export const createPlace = (p: NewPlace) =>
  rpc<string>('create_place', {
    p_category: p.category, p_name: p.name, p_lat: p.lat, p_lng: p.lng, p_access: p.access,
    p_description: p.description ?? null, p_access_notes: p.accessNotes ?? null, p_opening_hours: p.openingHours ?? null,
    p_months: p.months?.length ? p.months : null, p_species_ids: p.speciesIds?.length ? p.speciesIds : null,
    p_precision: p.precision ?? null, p_steward_contact: p.stewardContact ?? null, p_steward_aware: p.stewardAware ?? false,
    p_lang: p.lang ?? 'pt-BR', p_country: p.country ?? null,
  })

export const addObservation = (place: string, kind: ObservationKind, note?: string) =>
  rpc<number>('add_observation', { p_place: place, p_kind: kind, p_note: note ?? null })
export const updatePlace = (place: string, patch: Record<string, unknown>, summary?: string) =>
  rpc<'applied' | 'suggested'>('update_place', { p_place: place, p_patch: patch, p_summary: summary ?? null })
export const report = (targetType: 'place' | 'photo' | 'profile', target: string, reason: ReportReason, note?: string) =>
  rpc<number>('report', { p_target_type: targetType, p_target: target, p_reason: reason, p_note: note ?? null })
export const registerPhoto = (place: string, path: string, thumb?: string) =>
  rpc<string>('register_photo', { p_place: place, p_storage_path: path, p_thumb_path: thumb ?? null })
export const setMyProfile = (name: string, locale?: string) => rpc<void>('set_my_profile', { p_display_name: name, p_locale: locale ?? null })
export const exportMyData = () => rpc<unknown>('export_my_data')
export const deleteMyAccount = () => rpc<void>('delete_my_account')
export const currentRole = () => rpc<Role>('current_user_role')

// Moderation
export const moderationQueue = () => rpc<ModerationQueue>('moderation_queue')
export const moderatePlace = (id: string, action: 'publish' | 'suspend' | 'remove', reason: string) =>
  rpc<void>('moderate_place', { p_place: id, p_action: action, p_reason: reason })
export const reviewSuggestion = (id: number, accept: boolean, reason: string) =>
  rpc<void>('review_suggestion', { p_revision: id, p_accept: accept, p_reason: reason })
export const resolveReport = (id: number, status: 'resolved' | 'dismissed', reason: string) =>
  rpc<void>('resolve_report', { p_report: id, p_status: status, p_reason: reason })
export const mergePlaces = (keep: string, drop: string, reason: string) =>
  rpc<void>('merge_places', { p_keep: keep, p_drop: drop, p_reason: reason })
export const restoreRevision = (id: number, reason: string) => rpc<void>('restore_revision', { p_revision: id, p_reason: reason })

export interface ModerationQueue {
  pending_places: {
    id: string; name: string; category_slug: string; family: string; created_at: string; description: string | null
    access: Access; opening_hours: string | null; location_precision: Precision; lat: number; lng: number
    steward_aware: boolean | null; steward_contact: string | null; author: string | null; author_new: boolean; nearby: number
  }[]
  reports: { id: number; target_type: string; target_id: string; reason: ReportReason; note: string | null; created_at: string; place_name: string | null; place_status: string | null }[]
  suggestions: { id: number; place_id: string; place_name: string; patch: Record<string, unknown>; current: Record<string, unknown>; moves_location: boolean; summary: string | null; author: string | null; created_at: string }[]
  duplicates: { a: string; a_name: string; b: string; b_name: string; category_slug: string; distance_m: number }[]
}

export async function moderationLog(limit = 50) {
  const { data, error } = await client()
    .from('moderation_actions')
    .select('id, target_type, target_id, action, public_reason, automatic, created_at')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw new ApiError(error.code ?? 'unknown_error', error.message)
  return data as { id: number; target_type: string; target_id: string; action: string; public_reason: string; automatic: boolean; created_at: string }[]
}

export async function myPlaces(userId: string) {
  const { data, error } = await client()
    .from('places')
    .select('id, name, status, category_slug, created_at, last_seen_at')
    .eq('created_by', userId)
    .order('created_at', { ascending: false })
  if (error) throw new ApiError(error.code ?? 'unknown_error', error.message)
  return data as { id: string; name: string; status: string; category_slug: string; created_at: string; last_seen_at: string | null }[]
}

export async function myCounts(userId: string) {
  const c = client()
  const [places, obs, sugg] = await Promise.all([
    c.from('places').select('id', { count: 'exact', head: true }).eq('created_by', userId),
    c.from('observations').select('id', { count: 'exact', head: true }).eq('author_id', userId),
    c.from('revisions').select('id', { count: 'exact', head: true }).eq('author_id', userId).eq('kind', 'suggestion'),
  ])
  return { places: places.count ?? 0, observations: obs.count ?? 0, suggestions: sugg.count ?? 0 }
}

export async function myProfile(userId: string) {
  const { data } = await client().from('profiles').select('id, display_name, locale, role, created_at').eq('id', userId).maybeSingle()
  return data as { id: string; display_name: string | null; locale: string; role: Role; created_at: string } | null
}
