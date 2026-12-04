import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useTranslation } from 'react-i18next'
import { supabase } from './supabase'
import { ApiError, currentRole, fetchCategories } from './api'
import type { Category, Role } from './types'

interface AppState {
  categories: Category[]
  categoryBySlug: Record<string, Category>
  categoriesError: boolean
  session: Session | null
  authReady: boolean
  role: Role
  toast: (msg: string) => void
  errorMessage: (e: unknown) => string
}

const AppContext = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [categories, setCategories] = useState<Category[]>([])
  const [categoriesError, setCategoriesError] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(!supabase)
  const [role, setRole] = useState<Role>('visitor')
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (!supabase) return
    fetchCategories().then(setCategories).catch(() => setCategoriesError(true))
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) {
      setRole('visitor')
      return
    }
    currentRole().then(setRole).catch(() => setRole('contributor'))
  }, [session])

  const toast = useCallback((msg: string) => {
    setToastMsg(msg)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToastMsg(null), 4200)
  }, [])

  const errorMessage = useCallback(
    (e: unknown) => {
      const code = e instanceof ApiError ? e.code : e instanceof Error ? e.message : 'unknown_error'
      const key = `errors.${code}`
      const msg = t(key)
      return msg === key ? t('errors.unknown_error') : msg
    },
    [t],
  )

  const value = useMemo<AppState>(
    () => ({
      categories,
      categoryBySlug: Object.fromEntries(categories.map((c) => [c.slug, c])),
      categoriesError,
      session,
      authReady,
      role,
      toast,
      errorMessage,
    }),
    [categories, categoriesError, session, authReady, role, toast, errorMessage],
  )

  return (
    <AppContext.Provider value={value}>
      {children}
      {toastMsg && (
        <div className="toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </AppContext.Provider>
  )
}

export function useApp(): AppState {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp outside AppProvider')
  return ctx
}

const DRAFT_KEY = 'cl.draft'
export function saveDraft(d: unknown) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d))
  } catch {
    /* ignore */
  }
}
export function loadDraft<T>(): T | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}
export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* ignore */
  }
}

const VIEW_KEY = 'cl.lastView'
export function saveLastView(v: { lat: number; lng: number; zoom: number }) {
  try {
    localStorage.setItem(VIEW_KEY, JSON.stringify(v))
  } catch {
    /* ignore */
  }
}
export function loadLastView(): { lat: number; lng: number; zoom: number } | null {
  try {
    const raw = localStorage.getItem(VIEW_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}
